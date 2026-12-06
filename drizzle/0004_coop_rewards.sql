CREATE TABLE coop_reward_entitlements (
  player_id TEXT NOT NULL,
  run_id TEXT NOT NULL,
  mission TEXT NOT NULL CHECK (mission IN ('warden', 'nest')),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('normal', 'hard')),
  earned_at INTEGER NOT NULL,
  PRIMARY KEY (player_id, run_id)
);
--> statement-breakpoint
CREATE INDEX coop_reward_player_date ON coop_reward_entitlements (player_id, earned_at DESC);
--> statement-breakpoint
CREATE UNIQUE INDEX coop_reward_daily ON coop_reward_entitlements (player_id, mission, earned_at / 86400000);
--> statement-breakpoint
CREATE TRIGGER register_coop_rewards AFTER UPDATE OF state ON lobby_rooms
WHEN json_extract(NEW.state, '$.activity.run.boss.hp') = 0
  AND json_extract(OLD.state, '$.activity.run.boss.hp') IS NOT 0
BEGIN
  INSERT OR IGNORE INTO coop_reward_entitlements (player_id, run_id, mission, difficulty, earned_at)
  SELECT json_extract(participant.value, '$.account'),
    json_extract(NEW.state, '$.activity.run.id'),
    json_extract(NEW.state, '$.activity.mission'),
    json_extract(NEW.state, '$.activity.difficulty'),
    json_extract(NEW.state, '$.activity.run.boss.wonAt')
  FROM json_each(NEW.state, '$.rewardParticipants') AS participant
  JOIN json_each(NEW.state, '$.activity.run.boss.party') AS fighter
    ON json_extract(participant.value, '$.id') = json_extract(fighter.value, '$.id')
  WHERE json_extract(fighter.value, '$.acted') = 1;
END;
