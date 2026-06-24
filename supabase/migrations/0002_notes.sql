create table notes (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  author_id uuid not null references users(id) on delete cascade,
  body text not null check (length(btrim(body)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index notes_group_id_created_at_idx on notes (group_id, created_at desc);
create index notes_author_id_idx on notes (author_id);

grant select, insert on notes to authenticated;

alter table notes enable row level security;

create policy "members can read notes in their groups"
  on notes for select
  to authenticated
  using (
    exists (
      select 1
      from memberships m
      where m.user_id = auth.uid()
        and m.group_id = notes.group_id
    )
  );

create policy "members can create notes in their groups"
  on notes for insert
  to authenticated
  with check (
    author_id = auth.uid()
    and exists (
      select 1
      from memberships m
      where m.user_id = auth.uid()
        and m.group_id = notes.group_id
    )
  );