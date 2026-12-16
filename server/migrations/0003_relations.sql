CREATE TABLE crushes (
  sender_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sender_id, recipient_id),
  CHECK (sender_id <> recipient_id)
);

CREATE INDEX crushes_recipient_id_idx ON crushes (recipient_id);

CREATE TABLE uncrushes (
  withdrawer_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (withdrawer_id, target_id),
  CHECK (withdrawer_id <> target_id)
);

CREATE TABLE blocks (
  blocker_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

CREATE INDEX blocks_blocked_id_idx ON blocks (blocked_id);

CREATE TABLE fake_reports (
  reporter_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (reporter_id, target_id),
  CHECK (reporter_id <> target_id)
);

CREATE TABLE visits (
  visitor_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  visited_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  first_visited_at timestamptz NOT NULL,
  last_visited_at timestamptz NOT NULL,
  PRIMARY KEY (visitor_id, visited_id),
  CHECK (visitor_id <> visited_id)
);

CREATE INDEX visits_visited_id_last_visited_at_idx ON visits (visited_id, last_visited_at DESC);
