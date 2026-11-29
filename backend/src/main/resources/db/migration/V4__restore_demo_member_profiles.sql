-- Restore deterministic demo member profiles for databases that were migrated
-- before the member-management seed was available. This migration is safe to rerun.
INSERT INTO users (id, email, password_hash, role, status, created_at, updated_at)
SELECT seed.id, seed.email, seed.password_hash, 'MEMBER', 'ACTIVE', seed.created_at, seed.created_at
FROM (VALUES
    ('10000000-0000-4000-8000-000000000002'::uuid, 'member.one@example.test', '$2a$10$Bs/3dZfIpkNxhM2YAQkaweV5HymyS3ofo0rebYq1KVdxyFTlr1UjW', TIMESTAMPTZ '2026-01-02 00:00:00+00'),
    ('10000000-0000-4000-8000-000000000003'::uuid, 'member.two@example.test', '$2a$10$Bs/3dZfIpkNxhM2YAQkaweV5HymyS3ofo0rebYq1KVdxyFTlr1UjW', TIMESTAMPTZ '2026-01-03 00:00:00+00'),
    ('10000000-0000-4000-8000-000000000004'::uuid, 'member.three@example.test', '$2a$10$Bs/3dZfIpkNxhM2YAQkaweV5HymyS3ofo0rebYq1KVdxyFTlr1UjW', TIMESTAMPTZ '2026-01-04 00:00:00+00')
) AS seed(id,email,password_hash,created_at)
WHERE NOT EXISTS (SELECT 1 FROM users u WHERE lower(btrim(u.email))=seed.email)
  AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id=seed.id);

-- Create any missing member profile for the demo email, including when the user
-- row already existed under a different UUID in a pre-existing local database.
INSERT INTO members (id, user_id, display_name, birth_date, gender, registered_at, membership_tier,
                     order_count, total_spending, last_order_at, last_login_at, created_at, updated_at)
SELECT seed.member_id, u.id, seed.display_name, seed.birth_date, seed.gender, seed.registered_at,
       seed.membership_tier, seed.order_count, seed.total_spending, seed.last_order_at, seed.last_login_at,
       seed.registered_at, seed.last_login_at
FROM (VALUES
    ('20000000-0000-4000-8000-000000000001'::uuid, 'member.one@example.test', 'Demo Member One',
     DATE '1992-04-12', 'FEMALE', TIMESTAMPTZ '2024-01-10 08:00:00+00', 'GOLD', 8, 12500.00,
     TIMESTAMPTZ '2026-10-15 03:00:00+00', TIMESTAMPTZ '2026-11-20 02:00:00+00'),
    ('20000000-0000-4000-8000-000000000002'::uuid, 'member.two@example.test', 'Demo Member Two',
     DATE '1988-09-23', 'MALE', TIMESTAMPTZ '2023-06-01 08:00:00+00', 'SILVER', 3, 4200.00,
     TIMESTAMPTZ '2026-09-02 05:30:00+00', TIMESTAMPTZ '2026-11-18 01:00:00+00'),
    ('20000000-0000-4000-8000-000000000003'::uuid, 'member.three@example.test', 'Demo Member Three',
     DATE '1998-12-05', 'UNDISCLOSED', TIMESTAMPTZ '2025-03-15 08:00:00+00', 'STANDARD', 0, 0.00,
     NULL::timestamptz, NULL::timestamptz)
) AS seed(member_id,email,display_name,birth_date,gender,registered_at,membership_tier,order_count,total_spending,last_order_at,last_login_at)
JOIN users u ON lower(btrim(u.email))=seed.email AND u.role='MEMBER'
WHERE NOT EXISTS (SELECT 1 FROM members m WHERE m.user_id=u.id)
  AND NOT EXISTS (SELECT 1 FROM members m WHERE m.id=seed.member_id);
