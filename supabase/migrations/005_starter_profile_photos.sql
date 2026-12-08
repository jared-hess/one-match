-- Add cover art to existing starter profiles that still have an empty gallery.
update public.discovery_profiles as profile
set image_urls = array[starter.cover_url]
from (
  values
    ('5f3f4c7a-8a1b-4a0f-9f7a-9c2a6e1d1001'::uuid, '/starter-photos/dinner.svg'),
    ('5f3f4c7a-8a1b-4a0f-9f7a-9c2a6e1d1002'::uuid, '/starter-photos/laptop.svg'),
    ('5f3f4c7a-8a1b-4a0f-9f7a-9c2a6e1d1003'::uuid, '/starter-photos/cooking.svg'),
    ('5f3f4c7a-8a1b-4a0f-9f7a-9c2a6e1d1004'::uuid, '/starter-photos/fitness.svg'),
    ('5f3f4c7a-8a1b-4a0f-9f7a-9c2a6e1d1005'::uuid, '/starter-photos/coffee.svg'),
    ('5f3f4c7a-8a1b-4a0f-9f7a-9c2a6e1d1006'::uuid, '/starter-photos/outdoors.svg'),
    ('5f3f4c7a-8a1b-4a0f-9f7a-9c2a6e1d1007'::uuid, '/starter-photos/flowers.svg'),
    ('5f3f4c7a-8a1b-4a0f-9f7a-9c2a6e1d1008'::uuid, '/starter-photos/picnic.svg'),
    ('5f3f4c7a-8a1b-4a0f-9f7a-9c2a6e1d1009'::uuid, '/starter-photos/calendar.svg'),
    ('5f3f4c7a-8a1b-4a0f-9f7a-9c2a6e1d1010'::uuid, '/starter-photos/scarf.svg'),
    ('5f3f4c7a-8a1b-4a0f-9f7a-9c2a6e1d1011'::uuid, '/starter-photos/phone.svg'),
    ('5f3f4c7a-8a1b-4a0f-9f7a-9c2a6e1d1012'::uuid, '/starter-photos/receipt.svg')
) as starter(id, cover_url)
where profile.id = starter.id and cardinality(profile.image_urls) = 0;
