-- New enum values must be committed before anything can use them.
alter type public.bonus_type add value if not exists 'apy';
alter type public.queue_kind add value if not exists 'stale';
alter type public.queue_kind add value if not exists 'duplicate';
