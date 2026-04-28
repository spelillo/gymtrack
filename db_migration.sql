-- Add GPS tracking columns to workout_sessions table
ALTER TABLE workout_sessions 
ADD COLUMN IF NOT EXISTS gps_data JSONB,
ADD COLUMN IF NOT EXISTS has_gps_tracking BOOLEAN DEFAULT false;

-- Add unique constraint for referral codes if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_referral_code_unique') THEN
        ALTER TABLE users ADD CONSTRAINT users_referral_code_unique UNIQUE (referral_code);
    END IF;
END $$;
