export const VIEWER = 'viewer';
export const CANDIDATE = 'candidate';

const COMPATIBLE = `(CASE ${VIEWER}.gender WHEN 'man' THEN ${CANDIDATE}.seeks_men ELSE ${CANDIDATE}.seeks_women END)
  AND (CASE ${CANDIDATE}.gender WHEN 'man' THEN ${VIEWER}.seeks_men ELSE ${VIEWER}.seeks_women END)`;

const UNBLOCKED = `NOT EXISTS (
  SELECT 1 FROM blocks
  WHERE (blocks.blocker_id = ${VIEWER}.user_id AND blocks.blocked_id = ${CANDIDATE}.user_id)
     OR (blocks.blocker_id = ${CANDIDATE}.user_id AND blocks.blocked_id = ${VIEWER}.user_id)
)`;

export const VISIBLE_TO_VIEWER = `${CANDIDATE}.is_complete
  AND ${CANDIDATE}.user_id <> ${VIEWER}.user_id
  AND ${COMPATIBLE}
  AND ${UNBLOCKED}`;
