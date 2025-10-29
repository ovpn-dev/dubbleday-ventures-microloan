-- Dubbleday Ventures Database Schema
-- PostgreSQL 12+

-- Drop tables if they exist (for fresh setup)
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS loans CASCADE;
DROP TABLE IF EXISTS borrowers CASCADE;

-- Borrowers Table
CREATE TABLE borrowers (
    id SERIAL PRIMARY KEY,
    surname VARCHAR(100) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    middle_name VARCHAR(100),
    title VARCHAR(10),
    date_of_birth DATE,
    state_of_origin VARCHAR(50),
    lga VARCHAR(50),
    home_address TEXT NOT NULL,
    business_address TEXT,
    phone_number VARCHAR(20) NOT NULL,
    occupation VARCHAR(100) NOT NULL,
    monthly_income DECIMAL(15, 2),
    marital_status VARCHAR(20),
    dependants INTEGER,
    next_of_kin_name VARCHAR(200) NOT NULL,
    next_of_kin_phone VARCHAR(20) NOT NULL,
    guarantor_name VARCHAR(200) NOT NULL,
    guarantor_phone VARCHAR(20) NOT NULL,
    bvn VARCHAR(11) NOT NULL,
    bank_name VARCHAR(100) NOT NULL,
    account_name VARCHAR(200) NOT NULL,
    account_number VARCHAR(10) NOT NULL,
    passport_url TEXT,
    date_registered TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Loans Table
CREATE TABLE loans (
    id SERIAL PRIMARY KEY,
    borrower_id INTEGER NOT NULL REFERENCES borrowers(id) ON DELETE RESTRICT,
    amount_approved DECIMAL(15, 2) NOT NULL,
    daily_repayment DECIMAL(15, 2) NOT NULL,
    tenure_days INTEGER NOT NULL,
    disbursement_date DATE NOT NULL,
    repayment_start_date DATE NOT NULL,
    repayment_end_date DATE NOT NULL,
    disbursed_by_staff VARCHAR(100) NOT NULL,
    total_amount_repayable DECIMAL(15, 2) NOT NULL,
    processing_fee DECIMAL(15, 2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT positive_amount CHECK (amount_approved > 0),
    CONSTRAINT positive_repayment CHECK (daily_repayment > 0),
    CONSTRAINT positive_tenure CHECK (tenure_days > 0)
);

-- Payments Table
CREATE TABLE payments (
    id SERIAL PRIMARY KEY,
    loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE RESTRICT,
    amount_paid DECIMAL(15, 2) NOT NULL,
    date_paid DATE NOT NULL,
    paid_by_name VARCHAR(200),
    payment_method VARCHAR(20) NOT NULL DEFAULT 'bank_transfer',
    remark TEXT,
    balance_remaining DECIMAL(15, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT positive_payment CHECK (amount_paid > 0),
    CONSTRAINT valid_payment_method CHECK (payment_method IN ('bank_transfer', 'cash', 'mobile_money'))
);

-- Indexes for performance
CREATE INDEX idx_borrowers_phone ON borrowers(phone_number);
CREATE INDEX idx_borrowers_bvn ON borrowers(bvn);
CREATE INDEX idx_borrowers_status ON borrowers(status);
CREATE INDEX idx_loans_borrower ON loans(borrower_id);
CREATE INDEX idx_loans_status ON loans(status);
CREATE INDEX idx_loans_dates ON loans(disbursement_date, repayment_end_date);
CREATE INDEX idx_payments_loan ON payments(loan_id);
CREATE INDEX idx_payments_date ON payments(date_paid);

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_borrowers_updated_at BEFORE UPDATE ON borrowers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_loans_updated_at BEFORE UPDATE ON loans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Views for common queries

-- Active loans with borrower details
CREATE VIEW active_loans_view AS
SELECT 
    l.id as loan_id,
    l.borrower_id,
    b.first_name,
    b.surname,
    b.phone_number,
    l.amount_approved,
    l.daily_repayment,
    l.tenure_days,
    l.disbursement_date,
    l.repayment_end_date,
    l.total_amount_repayable,
    COALESCE(SUM(p.amount_paid), 0) as total_paid,
    l.total_amount_repayable - COALESCE(SUM(p.amount_paid), 0) as balance,
    l.status,
    CASE 
        WHEN l.repayment_end_date < CURRENT_DATE AND 
             l.total_amount_repayable - COALESCE(SUM(p.amount_paid), 0) > 0 
        THEN true 
        ELSE false 
    END as is_overdue
FROM loans l
JOIN borrowers b ON l.borrower_id = b.id
LEFT JOIN payments p ON l.id = p.loan_id
WHERE l.status = 'active'
GROUP BY l.id, b.id;

-- Dashboard statistics view
CREATE VIEW dashboard_stats AS
SELECT 
    COUNT(DISTINCT CASE WHEN l.status = 'active' THEN l.id END) as active_loans_count,
    COALESCE(SUM(l.amount_approved), 0) as total_disbursed,
    COALESCE(SUM(p.amount_paid), 0) as total_collected,
    COALESCE(SUM(CASE WHEN l.status = 'active' THEN l.total_amount_repayable END), 0) - 
        COALESCE(SUM(CASE WHEN l.status = 'active' THEN p.amount_paid END), 0) as total_outstanding
FROM loans l
LEFT JOIN payments p ON l.id = p.loan_id;

-- Sample data (optional - for testing)
-- Uncomment to insert test data


INSERT INTO borrowers (
    surname, first_name, middle_name, title, phone_number, 
    occupation, home_address, next_of_kin_name, next_of_kin_phone,
    guarantor_name, guarantor_phone, bvn, bank_name, account_name, account_number
) VALUES (
    'Okafor', 'Chidi', 'Emmanuel', 'Mr', '08012345678',
    'Trader', '15 Market Road, Ikeja', 'Ada Okafor', '08098765432',
    'Emeka Obi', '08087654321', '12345678901', 'GTBank', 'Chidi Okafor', '0123456789'
);

INSERT INTO loans (
    borrower_id, amount_approved, daily_repayment, tenure_days,
    disbursement_date, repayment_start_date, repayment_end_date,
    disbursed_by_staff, total_amount_repayable
) VALUES (
    1, 50000, 1667, 30,
    CURRENT_DATE, CURRENT_DATE, CURRENT_DATE + INTERVAL '30 days',
    'Admin User', 50000
);

INSERT INTO payments (
    loan_id, amount_paid, date_paid, payment_method, balance_remaining
) VALUES (
    1, 1667, CURRENT_DATE, 'bank_transfer', 48333
);
