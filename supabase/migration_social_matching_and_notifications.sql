-- ============================================================
-- MNUC MARKET — SOCIAL HANDLES, PEER MATCHING & FEED ALERTS
-- ============================================================

-- 1. Add Social Media Handles to public.profiles
alter table public.profiles
  add column if not exists instagram_url text,
  add column if not exists twitter_url text;

-- 2. "People Like You" Campus Affinity Matching RPC
-- Scores peers by shared course, year, interests, tech_stack, and communities.
-- Excludes self, banned users, admins, and already-followed users.
create or replace function public.get_suggested_peers(
  p_user_id uuid,
  p_limit integer default 8
)
returns table (
  id uuid,
  full_name text,
  username text,
  avatar_url text,
  course text,
  year_of_study text,
  builder_headline text,
  interests text[],
  tech_stack text[],
  is_verified boolean,
  open_to_collab boolean,
  match_score integer,
  match_reasons text[]
)
language sql
stable
security definer
as $$
  with me as (
    select
      p.id,
      p.course,
      p.year_of_study,
      coalesce(p.interests, '{}') as interests,
      coalesce(p.tech_stack, '{}') as tech_stack,
      coalesce(array(select cm.community_slug from public.community_members cm where cm.user_id = p.id), '{}') as my_comms
    from public.profiles p
    where p.id = p_user_id
  ),
  candidates as (
    select
      p.id,
      p.full_name,
      p.username,
      p.avatar_url,
      p.course,
      p.year_of_study,
      p.builder_headline,
      coalesce(p.interests, '{}') as interests,
      coalesce(p.tech_stack, '{}') as tech_stack,
      coalesce(p.is_verified, false) as is_verified,
      coalesce(p.open_to_collab, false) as open_to_collab,
      (case when me.course is not null and p.course = me.course then 35 else 0 end)
      + (case when me.year_of_study is not null and p.year_of_study = me.year_of_study then 15 else 0 end)
      + (coalesce(array_length(array(select unnest(coalesce(p.interests, '{}')) intersect select unnest(me.interests)), 1), 0) * 25)
      + (coalesce(array_length(array(select unnest(coalesce(p.tech_stack, '{}')) intersect select unnest(me.tech_stack)), 1), 0) * 25)
      + (coalesce((select count(*)::integer from public.community_members cm where cm.user_id = p.id and cm.community_slug = any(me.my_comms)), 0) * 20)
      + (case when coalesce(p.open_to_collab, false) then 10 else 0 end) as calc_score,
      array_remove(array[
        case when me.course is not null and p.course = me.course then 'Same course' else null end,
        case when coalesce(array_length(array(select unnest(coalesce(p.interests, '{}') || coalesce(p.tech_stack, '{}')) intersect select unnest(me.interests || me.tech_stack)), 1), 0) > 0
          then 'Shared: ' || array_to_string(array(select unnest(coalesce(p.interests, '{}') || coalesce(p.tech_stack, '{}')) intersect select unnest(me.interests || me.tech_stack) limit 2), ', ')
          else null end,
        case when me.year_of_study is not null and p.year_of_study = me.year_of_study then p.year_of_study else null end,
        case when coalesce(p.open_to_collab, false) then 'Open to collaborate' else null end
      ], null) as reasons
    from public.profiles p
    cross join me
    where p.id <> p_user_id
      and coalesce(p.is_banned, false) = false
      and coalesce(p.is_admin, false) = false
      and not exists (
        select 1 from public.follows f
        where f.follower_id = p_user_id and f.following_id = p.id
      )
  )
  select
    c.id,
    c.full_name,
    c.username,
    c.avatar_url,
    c.course,
    c.year_of_study,
    c.builder_headline,
    c.interests,
    c.tech_stack,
    c.is_verified,
    c.open_to_collab,
    c.calc_score as match_score,
    c.reasons as match_reasons
  from candidates c
  order by c.calc_score desc, c.is_verified desc
  limit greatest(1, least(p_limit, 20));
$$;

grant execute on function public.get_suggested_peers(uuid, integer) to authenticated;

-- 3. Automatic In-App Notifications for Feed Comments & Likes
create or replace function public.trg_notify_feed_comment()
returns trigger as $$
declare
  post_owner uuid;
  post_title text;
  actor_name text;
begin
  select author_id, coalesce(title, left(body, 45)) into post_owner, post_title
  from public.community_posts where id = new.post_id;

  if post_owner is not null and post_owner <> new.author_id then
    select coalesce(full_name, username, 'Someone') into actor_name
    from public.profiles where id = new.author_id;

    insert into public.notifications (user_id, type, title, body, link)
    values (
      post_owner,
      'message',
      actor_name || ' replied to your post',
      coalesce(post_title, 'Tap to view the conversation'),
      'feed.html?post=' || new.post_id::text
    );
  end if;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_feed_comment_notify on public.community_comments;
create trigger trg_feed_comment_notify
  after insert on public.community_comments
  for each row execute function public.trg_notify_feed_comment();

create or replace function public.trg_notify_feed_like()
returns trigger as $$
declare
  post_owner uuid;
  actor_name text;
  recent_exists boolean;
begin
  if new.target_type <> 'post' then
    return new;
  end if;

  select author_id into post_owner
  from public.community_posts where id = new.target_id;

  if post_owner is not null and post_owner <> new.user_id then
    select exists(
      select 1 from public.notifications
      where user_id = post_owner
        and link = 'feed.html?post=' || new.target_id::text
        and created_at > now() - interval '15 minutes'
    ) into recent_exists;

    if not recent_exists then
      select coalesce(full_name, username, 'Someone') into actor_name
      from public.profiles where id = new.user_id;

      insert into public.notifications (user_id, type, title, body, link)
      values (
        post_owner,
        'system',
        actor_name || ' liked your campus post',
        'Tap to view your thread on MNUC Feed',
        'feed.html?post=' || new.target_id::text
      );
    end if;
  end if;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_feed_like_notify on public.community_likes;
create trigger trg_feed_like_notify
  after insert on public.community_likes
  for each row execute function public.trg_notify_feed_like();
