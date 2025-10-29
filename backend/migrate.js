require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'dubbleday_ventures',
  password: process.env.DB_PASSWORD || '',
  port: process.env.DB_PORT || 5432,
});

// Your localStorage data
const borrowersData = [
  {
    "id": "1761642311775",
    "surname": "Obasi",
    "first_name": "Victor",
    "middle_name": "Nwankwo",
    "title": "Mr",
    "date_of_birth": "1999-12-04",
    "state_of_origin": "Abia",
    "lga": "Ututu",
    "home_address": "4b, Irewole close, Aseese, Ogun State.",
    "business_address": "4b, Irewole close, Aseese, Ogun State.",
    "phone_number": "08135322430",
    "occupation": "Web developer",
    "monthly_income": "50000",
    "marital_status": "Single",
    "dependants": "0",
    "next_of_kin_name": "Obasi Ada Judith",
    "next_of_kin_phone": "08039199486",
    "guarantor_name": "Obasi Ada Judith",
    "guarantor_phone": "08039199486",
    "bvn": "2134875689",
    "bank_name": "Kuda MFB",
    "account_name": "Obasi Victor Nwankwo",
    "account_number": "2007104738",
    "date_registered": "2025-10-28T09:05:11.775Z",
    "status": "active"
  },
  {
    "id": "1761643640531",
    "surname": "Obasi",
    "first_name": "Mazi",
    "middle_name": "Colman",
    "title": "Mr",
    "date_of_birth": "1950-01-18",
    "state_of_origin": "Abia",
    "lga": "Ututu",
    "home_address": "39, Afe-Olusegun street, Ishashi, Akute, Ogun state.",
    "business_address": "39, Afe-Olusegun street, Ishashi, Akute, Ogun state.",
    "phone_number": "08033353229",
    "occupation": "ISO Consultant",
    "monthly_income": "250000",
    "marital_status": "Married",
    "dependants": "3",
    "next_of_kin_name": "Obasi Victor",
    "next_of_kin_phone": "08135322430",
    "guarantor_name": "08135322430",
    "guarantor_phone": "08135322430",
    "bvn": "2493857419",
    "bank_name": "United Bank for Africa",
    "account_name": "Doubleday Expressions",
    "account_number": "2133411964",
    "date_registered": "2025-10-28T09:27:20.531Z",
    "status": "active"
  }
];

const loansData = [
  {
    "id": "1761642373055",
    "borrower_id": "1761642311775",
    "amount_approved": 30000,
    "daily_repayment": 1000,
    "tenure_days": 30,
    "disbursement_date": "2025-10-28",
    "repayment_start_date": "2025-10-28",
    "repayment_end_date": "2025-11-27",
    "disbursed_by_staff": "Judith Obasi",
    "total_amount_repayable": 30000,
    "status": "active"
  },
  {
    "id": "1761643692476",
    "borrower_id": "1761643640531",
    "amount_approved": 40000,
    "daily_repayment": 1333.3333333333333,
    "tenure_days": 30,
    "disbursement_date": "2025-10-28",
    "repayment_start_date": "2025-10-28",
    "repayment_end_date": "2025-11-27",
    "disbursed_by_staff": "Judith Obasi",
    "total_amount_repayable": 40000,
    "status": "active"
  }
];

const paymentsData = [
  {
    "id": "1761642523173",
    "loan_id": "1761642373055",
    "amount_paid": 1000,
    "date_paid": "2025-10-28",
    "paid_by_name": "Victor Obasi",
    "payment_method": "bank_transfer",
    "remark": "",
    "balance_remaining": 29000
  },
  {
    "id": "1761643722514",
    "loan_id": "1761643692476",
    "amount_paid": 1500,
    "date_paid": "2025-10-28",
    "paid_by_name": "Mazi Obasi",
    "payment_method": "bank_transfer",
    "remark": "",
    "balance_remaining": 38500
  }
];

async function migrate() {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');

    console.log('Starting migration...');

    // Migrate borrowers
    console.log('Migrating borrowers...');
    for (const borrower of borrowersData) {
      await client.query(
        `INSERT INTO borrowers (
          surname, first_name, middle_name, title, date_of_birth,
          state_of_origin, lga, home_address, business_address,
          phone_number, occupation, monthly_income, marital_status,
          dependants, next_of_kin_name, next_of_kin_phone,
          guarantor_name, guarantor_phone, bvn,
          bank_name, account_name, account_number, date_registered, status
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14,
          $15, $16, $17, $18, $19, $20, $21, $22, $23, $24
        )`,
        [
          borrower.surname, borrower.first_name, borrower.middle_name,
          borrower.title, borrower.date_of_birth, borrower.state_of_origin,
          borrower.lga, borrower.home_address, borrower.business_address,
          borrower.phone_number, borrower.occupation, borrower.monthly_income,
          borrower.marital_status, borrower.dependants, borrower.next_of_kin_name,
          borrower.next_of_kin_phone, borrower.guarantor_name, borrower.guarantor_phone,
          borrower.bvn, borrower.bank_name, borrower.account_name,
          borrower.account_number, borrower.date_registered, borrower.status
        ]
      );
    }
    console.log(`✓ Migrated ${borrowersData.length} borrowers`);

    // Get borrower ID mapping (old ID -> new ID)
    const borrowerMapping = {};
    for (const borrower of borrowersData) {
      const result = await client.query(
        'SELECT id FROM borrowers WHERE phone_number = $1',
        [borrower.phone_number]
      );
      borrowerMapping[borrower.id] = result.rows[0].id;
    }

    // Migrate loans
    console.log('Migrating loans...');
    const loanMapping = {};
    for (const loan of loansData) {
      const result = await client.query(
        `INSERT INTO loans (
          borrower_id, amount_approved, daily_repayment, tenure_days,
          disbursement_date, repayment_start_date, repayment_end_date,
          disbursed_by_staff, total_amount_repayable, status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING id`,
        [
          borrowerMapping[loan.borrower_id], 
          loan.amount_approved, 
          loan.daily_repayment,
          loan.tenure_days, 
          loan.disbursement_date, 
          loan.repayment_start_date,
          loan.repayment_end_date, 
          loan.disbursed_by_staff,
          loan.total_amount_repayable, 
          loan.status
        ]
      );
      loanMapping[loan.id] = result.rows[0].id;
    }
    console.log(`✓ Migrated ${loansData.length} loans`);

    // Migrate payments
    console.log('Migrating payments...');
    for (const payment of paymentsData) {
      await client.query(
        `INSERT INTO payments (
          loan_id, amount_paid, date_paid, paid_by_name,
          payment_method, remark, balance_remaining
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          loanMapping[payment.loan_id], 
          payment.amount_paid, 
          payment.date_paid,
          payment.paid_by_name, 
          payment.payment_method, 
          payment.remark,
          payment.balance_remaining
        ]
      );
    }
    console.log(`✓ Migrated ${paymentsData.length} payments`);

    await client.query('COMMIT');
    console.log('\n✓ Migration completed successfully!');
    
    // Show summary
    const summary = await client.query(`
      SELECT 
        (SELECT COUNT(*) FROM borrowers) as borrowers_count,
        (SELECT COUNT(*) FROM loans) as loans_count,
        (SELECT COUNT(*) FROM payments) as payments_count
    `);
    console.log('\nDatabase Summary:');
    console.log(`  Borrowers: ${summary.rows[0].borrowers_count}`);
    console.log(`  Loans: ${summary.rows[0].loans_count}`);
    console.log(`  Payments: ${summary.rows[0].payments_count}`);
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Migration error:', error.message);
    console.error(error);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();