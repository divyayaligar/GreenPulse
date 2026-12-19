CREATE DATABASE IF NOT EXISTS greenpulse
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE greenpulse;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user','admin') NOT NULL DEFAULT 'user',
  college VARCHAR(160) NULL,
  points INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS state_emissions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  state_name VARCHAR(100) NOT NULL,
  year SMALLINT NOT NULL,
  carbon_emissions_mtco2 DECIMAL(14,2) NOT NULL,
  gdp_billion_inr DECIMAL(14,2) NOT NULL,
  urbanization_percent DECIMAL(6,2) NOT NULL,
  energy_use_twh DECIMAL(14,2) NOT NULL,
  UNIQUE KEY uq_state_year (state_name, year),
  INDEX idx_state_year (state_name, year)
);

CREATE TABLE IF NOT EXISTS footprint_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  log_date DATE NOT NULL,
  transport_kg DECIMAL(12,3) NOT NULL DEFAULT 0,
  electricity_kg DECIMAL(12,3) NOT NULL DEFAULT 0,
  other_kg DECIMAL(12,3) NOT NULL DEFAULT 0,
  total_kg DECIMAL(12,3) NOT NULL DEFAULT 0,
  notes VARCHAR(255) NULL,
  category_breakdown JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_date (user_id, log_date)
);

CREATE TABLE IF NOT EXISTS carbon_goals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  month_key CHAR(7) NOT NULL,
  target_kg DECIMAL(12,3) NOT NULL,
  baseline_kg DECIMAL(12,3) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_month (user_id, month_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS quiz_questions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  question TEXT NOT NULL,
  option_a VARCHAR(255) NOT NULL,
  option_b VARCHAR(255) NOT NULL,
  option_c VARCHAR(255) NOT NULL,
  option_d VARCHAR(255) NOT NULL,
  correct_option ENUM('A','B','C','D') NOT NULL,
  explanation TEXT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  score INT NOT NULL,
  total_questions INT NOT NULL,
  points_awarded INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS challenges (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  points INT NOT NULL DEFAULT 10,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS user_challenges (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  challenge_id INT NOT NULL,
  completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_challenge (user_id, challenge_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (challenge_id) REFERENCES challenges(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS pledges (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  pledge_text VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

INSERT INTO quiz_questions
(question, option_a, option_b, option_c, option_d, correct_option, explanation)
SELECT 'Which gas is most commonly used as the main indicator in a carbon footprint?',
       'Oxygen','Carbon dioxide','Nitrogen','Helium','B',
       'Carbon dioxide is a major greenhouse gas and a common footprint reporting metric.'
WHERE NOT EXISTS (SELECT 1 FROM quiz_questions);

INSERT INTO quiz_questions
(question, option_a, option_b, option_c, option_d, correct_option, explanation)
SELECT 'Which action can reduce emissions from commuting?',
       'Drive alone for every trip','Keep engine idling','Use public transport','Take longer routes','C',
       'Public transport can reduce per-passenger travel emissions.'
WHERE (SELECT COUNT(*) FROM quiz_questions) < 2;

INSERT INTO challenges (title, description, points)
SELECT 'Switch-off check', 'For one day, switch off lights and devices when they are not needed.', 10
WHERE NOT EXISTS (SELECT 1 FROM challenges);

INSERT INTO challenges (title, description, points)
SELECT 'Greener commute', 'Try walking, cycling, carpooling or public transport for a suitable journey.', 15
WHERE (SELECT COUNT(*) FROM challenges) < 2;

INSERT INTO challenges (title, description, points)
SELECT 'Track your footprint', 'Record your transport and electricity activity in your Carbon Diary.', 10
WHERE (SELECT COUNT(*) FROM challenges) < 3;
