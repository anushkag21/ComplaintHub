-- ============================================================
-- setup.sql — MySQL Setup for Complaint Management System
-- ============================================================
-- Run this file in MySQL Workbench or MySQL terminal:
--   mysql -u root -p < setup.sql
-- ============================================================


-- Step 1: Create the database
CREATE DATABASE IF NOT EXISTS complaint_db;
USE complaint_db;


-- Step 2: Create the complaints table (with ALL required columns)
-- BUG FIX: Added complaint_id, priority, sentiment columns
-- BUG FIX: status ENUM now includes 'In Progress'
DROP TABLE IF EXISTS complaints;

CREATE TABLE complaints (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  complaint_id   VARCHAR(20),
  customer_name  VARCHAR(150)  NOT NULL,
  complaint_type ENUM('Credit Card','Debit Card','Loan','Other') NOT NULL,
  description    TEXT          NOT NULL,
  date           DATE          NOT NULL,
  status         ENUM('Pending','In Progress','Resolved') NOT NULL DEFAULT 'Pending',
  priority       ENUM('High','Medium','Low')              NOT NULL DEFAULT 'Low',
  sentiment      ENUM('Angry','Neutral','Happy')          NOT NULL DEFAULT 'Neutral',
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


-- Step 3: (Optional) Insert sample data for testing
INSERT INTO complaints
  (complaint_id, customer_name, complaint_type, description, date, status, priority, sentiment)
VALUES
  ('CMP-2026-0001','Ravi Kumar',   'Credit Card','Unauthorized transaction of Rs 5000 on my credit card. This is fraud!', '2026-04-10','Pending',    'High',   'Angry'),
  ('CMP-2026-0002','Priya Sharma', 'Debit Card', 'ATM transaction failed but amount was debited from my account.',        '2026-04-12','Resolved',   'Medium', 'Neutral'),
  ('CMP-2026-0003','Amit Patel',   'Loan',       'Loan EMI deducted twice in the month of March. Serious issue.',        '2026-03-31','In Progress','High',   'Angry'),
  ('CMP-2026-0004','Sunita Das',   'Credit Card','I was charged an annual fee without prior notice.',                    '2026-04-01','Resolved',   'Medium', 'Neutral'),
  ('CMP-2026-0005','Rajesh Singh', 'Other',      'My net banking account is locked and I cannot reset the password.',   '2026-04-15','Pending',    'Low',    'Neutral');


-- Step 4: Verify the table was created
SELECT * FROM complaints;

-- ============================================================
-- USEFUL QUERIES FOR TABLEAU CONNECTION
-- ============================================================

-- All complaints (connect this to Tableau)
-- SELECT * FROM complaints;

-- Complaints grouped by type (for bar chart)
-- SELECT complaint_type, COUNT(*) AS total FROM complaints GROUP BY complaint_type;

-- Complaints grouped by month and year (for trend chart)
-- SELECT YEAR(date) AS year, MONTH(date) AS month, COUNT(*) AS total
-- FROM complaints GROUP BY year, month ORDER BY year, month;

-- Status breakdown
-- SELECT status, COUNT(*) AS count FROM complaints GROUP BY status;

-- Priority breakdown
-- SELECT priority, COUNT(*) AS count FROM complaints GROUP BY priority;

-- Sentiment breakdown
-- SELECT sentiment, COUNT(*) AS count FROM complaints GROUP BY sentiment;
