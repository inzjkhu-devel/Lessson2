create table public.teacher_profiles (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  name text not null, school text not null, subject text not null,
  classes text not null, language text not null, academic_year text not null
);
create table public.curriculum_plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  unique (owner_id,label), unique(id,owner_id)
);
create table public.subjects (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null, unique(id,owner_id)
);
create table public.classes (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
  label text not null, unique(id,owner_id)
);
create table public.academic_terms (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
  school_year text not null, number integer not null check(number between 1 and 4),
  starts_on date not null, ends_on date not null check(ends_on >= starts_on), unique(id,owner_id)
);
alter table public.curriculum_plans
  add column subject_id uuid, add column class_id uuid, add column term_id uuid,
  add foreign key (subject_id,owner_id) references public.subjects(id,owner_id),
  add foreign key (class_id,owner_id) references public.classes(id,owner_id),
  add foreign key (term_id,owner_id) references public.academic_terms(id,owner_id);

create table public.topics (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null, plan_id uuid not null,
  title text not null, section text not null, objectives text not null,
  planned_hours integer not null check(planned_hours > 0),
  minimum_hours integer not null check(minimum_hours between 1 and planned_hours),
  priority integer not null check(priority between 1 and 5),
  difficulty integer not null check(difficulty between 1 and 5),
  kind text not null check(kind in ('lesson','assessment')),
  foreign key (plan_id,owner_id) references public.curriculum_plans(id,owner_id) on delete cascade,
  unique(id,plan_id,owner_id)
);
create table public.topic_dependencies (
  owner_id uuid not null, plan_id uuid not null, topic_id uuid not null, prerequisite_id uuid not null,
  primary key(topic_id,prerequisite_id), check (topic_id <> prerequisite_id),
  foreign key (topic_id,plan_id,owner_id) references public.topics(id,plan_id,owner_id) on delete cascade,
  foreign key (prerequisite_id,plan_id,owner_id) references public.topics(id,plan_id,owner_id) on delete cascade
);
create table public.scheduled_lessons (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null, plan_id uuid not null, topic_id uuid not null,
  planned_on date not null, actual_on date, hours integer not null check(hours > 0),
  status text not null check(status in ('planned','done','cancelled','recovered')), fixed boolean not null default false,
  foreign key (topic_id,plan_id,owner_id) references public.topics(id,plan_id,owner_id) on delete cascade,
  unique(id,plan_id,owner_id)
);
create table public.cancellation_events (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null, plan_id uuid not null, lesson_id uuid not null,
  reason text not null, lost_hours integer not null check(lost_hours > 0), transferable boolean not null,
  notes text not null default '', created_at timestamptz not null default now(),
  foreign key (lesson_id,plan_id,owner_id) references public.scheduled_lessons(id,plan_id,owner_id) on delete cascade
);
create table public.availability_slots (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null, plan_id uuid not null,
  slot_date date not null, hours integer not null check(hours > 0),
  kind text not null check(kind in ('regular','extra','blocked')), confirmed boolean not null default false,
  foreign key (plan_id,owner_id) references public.curriculum_plans(id,owner_id) on delete cascade
);
create table public.recovery_scenarios (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null, plan_id uuid not null,
  mode text not null check(mode in ('A','B','C')), result jsonb not null, approved_at timestamptz,
  foreign key (plan_id,owner_id) references public.curriculum_plans(id,owner_id) on delete cascade
);
create table public.plan_versions (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null, plan_id uuid not null,
  snapshot jsonb not null, created_at timestamptz not null default now(),
  foreign key (plan_id,owner_id) references public.curriculum_plans(id,owner_id) on delete cascade,
  unique(id,plan_id,owner_id)
);
create table public.change_history (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null, plan_id uuid not null, version_id uuid not null,
  action text not null, created_at timestamptz not null default now(),
  foreign key (version_id,plan_id,owner_id) references public.plan_versions(id,plan_id,owner_id) on delete cascade
);
create table public.reports (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null, plan_id uuid not null,
  kind text not null, approved_at timestamptz, created_at timestamptz not null default now(),
  foreign key (plan_id,owner_id) references public.curriculum_plans(id,owner_id) on delete cascade
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid, kind text not null, payload jsonb not null default '{}'::jsonb,
  seen_at timestamptz, created_at timestamptz not null default now(),
  foreign key (plan_id,owner_id) references public.curriculum_plans(id,owner_id) on delete cascade
);
do $$
declare entity text;
begin
  foreach entity in array array['teacher_profiles','curriculum_plans','subjects','classes','academic_terms','topics','topic_dependencies','scheduled_lessons','cancellation_events','availability_slots','recovery_scenarios','plan_versions','change_history','reports','notifications']
  loop
    execute format('alter table public.%I enable row level security', entity);
    execute format('revoke all on public.%I from anon', entity);
    execute format('grant select, insert, update, delete on public.%I to authenticated', entity);
    execute format('create policy owner_access on public.%I for all to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()))', entity);
  end loop;
end
$$;
