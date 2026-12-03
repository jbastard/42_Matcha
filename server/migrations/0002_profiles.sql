CREATE TABLE profiles (
  user_id uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  gender text CHECK (gender IN ('man', 'woman')),
  seeks_men boolean NOT NULL DEFAULT true,
  seeks_women boolean NOT NULL DEFAULT true,
  biography text CHECK (char_length(biography) BETWEEN 1 AND 500),
  birth_date date,
  location geography(Point, 4326),
  location_label text,
  location_source text CHECK (location_source IN ('gps', 'manual')),
  location_updated_at timestamptz,
  popularity_score smallint NOT NULL DEFAULT 0 CHECK (popularity_score BETWEEN 0 AND 100),
  is_complete boolean NOT NULL DEFAULT false,
  CHECK (seeks_men OR seeks_women)
);

CREATE INDEX profiles_location_idx ON profiles USING gist (location);
CREATE INDEX profiles_complete_idx ON profiles (user_id) WHERE is_complete;
CREATE INDEX profiles_popularity_score_idx ON profiles (popularity_score);
CREATE INDEX profiles_birth_date_idx ON profiles (birth_date);

CREATE TABLE photos (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  is_profile_picture boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX photos_profile_picture_key ON photos (user_id) WHERE is_profile_picture;

CREATE TABLE tags (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE CHECK (name ~ '^[a-z0-9-]{2,30}$')
);

CREATE TABLE profile_tags (
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  tag_id bigint NOT NULL REFERENCES tags (id),
  PRIMARY KEY (user_id, tag_id)
);

CREATE INDEX profile_tags_tag_id_idx ON profile_tags (tag_id);

CREATE TABLE geocode_cache (
  kind text NOT NULL CHECK (kind IN ('reverse', 'search')),
  query text NOT NULL,
  response jsonb NOT NULL,
  fetched_at timestamptz NOT NULL,
  PRIMARY KEY (kind, query)
);

INSERT INTO profiles (user_id) SELECT id FROM users;
