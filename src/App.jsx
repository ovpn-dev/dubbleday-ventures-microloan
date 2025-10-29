import React, { useState, useEffect } from 'react';
import { Search, Plus, DollarSign, Users, TrendingUp, Calendar, Phone, User, AlertCircle } from 'lucide-react';
import './storage';
import api from './services/api';

// Storage keys
const BORROWERS_KEY = 'borrowers';
const LOANS_KEY = 'loans';
const PAYMENTS_KEY = 'payments';

const MicroLoanDashboard = () => {
  const [view, setView] = useState('dashboard');
  const [borrowers, setBorrowers] = useState([]);
  const [loans, setLoans] = useState([]);
  const [payments, setPayments] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLoan, setSelectedLoan] = useState(null);
  const [loading, setLoading] = useState(true);

  // Load data on mount
  useEffect(() => {
    loadData();
  }, []);

const loadData = async () => {
  try {
    const [borrowersData, loansData, paymentsData] = await Promise.all([
      api.getBorrowers(),
      api.getLoans('active'),
      api.getPayments()
    ]);

    setBorrowers(borrowersData);
    setLoans(loansData);
    setPayments(paymentsData);
  } catch (error) {
    console.error('Error loading data:', error);
    alert('Failed to load data. Please check your connection.');
  } finally {
    setLoading(false);
  }
};

// Change saveBorrowers
const saveBorrowers = async (data) => {
  try {
    const newBorrower = data[data.length - 1]; // Get the new one
    const created = await api.createBorrower(newBorrower);
    setBorrowers([...borrowers, created]);
    return true;
  } catch (error) {
    console.error('Error saving borrower:', error);
    alert('Error saving borrower: ' + error.message);
    return false;
  }
};

// Change saveLoans
const saveLoans = async (data) => {
  try {
    const newLoan = data[data.length - 1];
    const created = await api.disburseLoan(newLoan);
    setLoans([...loans, created]);
    return true;
  } catch (error) {
    console.error('Error saving loan:', error);
    alert('Error saving loan: ' + error.message);
    return false;
  }
};

// Change savePayments
const savePayments = async (data) => {
  try {
    const newPayment = data[data.length - 1];
    const created = await api.recordPayment(newPayment);
    setPayments([...payments, created]);
    await loadData(); // Reload to get updated balances
    return true;
  } catch (error) {
    console.error('Error saving payment:', error);
    alert('Error saving payment: ' + error.message);
    return false;
  }
};

  // Calculate stats
  const activeLoans = loans.filter(l => l.status === 'active');
  const totalDisbursed = loans.reduce((sum, l) => sum + parseFloat(l.amount_approved || 0), 0);
  const totalCollected = payments.reduce((sum, p) => sum + parseFloat(p.amount_paid || 0), 0);
  const totalOutstanding = activeLoans.reduce((sum, l) => {
    const loanPayments = payments.filter(p => p.loan_id === l.id);
    const paid = loanPayments.reduce((s, p) => s + parseFloat(p.amount_paid || 0), 0);
    return sum + (parseFloat(l.total_amount_repayable || l.amount_approved) - paid);
  }, 0);

  // Get today's collections
  const today = new Date().toISOString().split('T')[0];
  const todayCollections = payments.filter(p => p.date_paid === today);
  const todayTotal = todayCollections.reduce((sum, p) => sum + parseFloat(p.amount_paid || 0), 0);

  // Get overdue loans
  const overdueLoans = activeLoans.filter(l => {
    const endDate = new Date(l.repayment_end_date);
    return endDate < new Date();
  });

  if (loading) {
    return <div className="flex items-center justify-center h-screen">
      <div className="text-lg">Loading...</div>
    </div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-blue-600 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <h1 className="text-2xl font-bold">Dubbleday Ventures</h1>
          <p className="text-blue-100 text-sm">Daily Loan Management System</p>
        </div>
      </div>

      {/* Navigation */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex space-x-1 overflow-x-auto">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: TrendingUp },
              { id: 'loans', label: 'Active Loans', icon: DollarSign },
              { id: 'borrowers', label: 'Borrowers', icon: Users },
              { id: 'add-borrower', label: '+ Add Borrower', icon: Plus },
              { id: 'disburse', label: '+ Disburse Loan', icon: Plus },
              { id: 'payment', label: 'Record Payment', icon: Calendar }
            ].map(item => (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                className={`flex items-center space-x-2 px-4 py-3 border-b-2 transition-colors whitespace-nowrap ${
                  view === item.id
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-600 hover:text-gray-900'
                }`}
              >
                <item.icon size={18} />
                <span className="text-sm font-medium">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        {view === 'dashboard' && (
          <DashboardView 
            activeLoans={activeLoans.length}
            totalDisbursed={totalDisbursed}
            totalCollected={totalCollected}
            totalOutstanding={totalOutstanding}
            todayTotal={todayTotal}
            overdueLoans={overdueLoans}
            loans={loans}
            borrowers={borrowers}
            payments={payments}
            onViewLoan={(loan) => {
              setSelectedLoan(loan);
              setView('loan-detail');
            }}
          />
        )}

        {view === 'loans' && (
          <ActiveLoansView 
            loans={activeLoans}
            borrowers={borrowers}
            payments={payments}
            onViewLoan={(loan) => {
              setSelectedLoan(loan);
              setView('loan-detail');
            }}
          />
        )}

        {view === 'borrowers' && (
          <BorrowersView 
            borrowers={borrowers}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
          />
        )}

        {view === 'add-borrower' && (
          <AddBorrowerForm 
            borrowers={borrowers}
            onSave={saveBorrowers}
            onCancel={() => setView('borrowers')}
          />
        )}

        {view === 'disburse' && (
          <DisburseLoanForm 
            borrowers={borrowers}
            loans={loans}
            onSave={saveLoans}
            onCancel={() => setView('loans')}
          />
        )}

        {view === 'payment' && (
          <RecordPaymentForm 
            loans={activeLoans}
            borrowers={borrowers}
            payments={payments}
            onSave={savePayments}
            onCancel={() => setView('dashboard')}
          />
        )}

        {view === 'loan-detail' && selectedLoan && (
          <LoanDetailView 
            loan={selectedLoan}
            borrower={borrowers.find(b => b.id === selectedLoan.borrower_id)}
            payments={payments.filter(p => p.loan_id === selectedLoan.id)}
            onBack={() => setView('loans')}
            allPayments={payments}
            onSavePayments={savePayments}
          />
        )}
      </div>
    </div>
  );
};

// Dashboard View
const DashboardView = ({ activeLoans, totalDisbursed, totalCollected, totalOutstanding, todayTotal, overdueLoans, loans, borrowers, payments, onViewLoan }) => {
  const recentLoans = loans.slice(-5).reverse();
  
  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Active Loans" value={activeLoans} icon={DollarSign} color="blue" />
        <StatCard title="Total Disbursed" value={`₦${totalDisbursed.toLocaleString()}`} icon={TrendingUp} color="green" />
        <StatCard title="Total Collected" value={`₦${totalCollected.toLocaleString()}`} icon={Calendar} color="purple" />
        <StatCard title="Outstanding" value={`₦${totalOutstanding.toLocaleString()}`} icon={AlertCircle} color="orange" />
      </div>

      {/* Today's Collections */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Today's Collections</h2>
        <div className="text-3xl font-bold text-green-600">₦{todayTotal.toLocaleString()}</div>
      </div>

      {/* Overdue Loans Alert */}
      {overdueLoans.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center space-x-2 text-red-800 mb-2">
            <AlertCircle size={20} />
            <h3 className="font-semibold">Overdue Loans ({overdueLoans.length})</h3>
          </div>
          <div className="space-y-2">
            {overdueLoans.slice(0, 5).map(loan => {
              const borrower = borrowers.find(b => b.id === loan.borrower_id);
              return (
                <div key={loan.id} className="flex justify-between items-center text-sm">
                  <span>{borrower?.first_name} {borrower?.surname}</span>
                  <span className="text-red-600 font-medium">₦{loan.amount_approved.toLocaleString()}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Loans */}
      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b">
          <h2 className="text-lg font-semibold">Recent Loans</h2>
        </div>
        <div className="divide-y">
          {recentLoans.map(loan => {
            const borrower = borrowers.find(b => b.id === loan.borrower_id);
            const loanPayments = payments.filter(p => p.loan_id === loan.id);
            const paid = loanPayments.reduce((s, p) => s + parseFloat(p.amount_paid || 0), 0);
            const balance = parseFloat(loan.total_amount_repayable || loan.amount_approved) - paid;
            
            return (
              <div key={loan.id} className="p-4 hover:bg-gray-50 cursor-pointer" onClick={() => onViewLoan(loan)}>
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-medium">{borrower?.first_name} {borrower?.surname}</div>
                    <div className="text-sm text-gray-600">{borrower?.phone_number}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">₦{loan.amount_approved.toLocaleString()}</div>
                    <div className="text-sm text-gray-600">Balance: ₦{balance.toLocaleString()}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// Stat Card Component
const StatCard = ({ title, value, icon: Icon, color }) => {
  const colorClasses = {
    blue: 'bg-blue-500',
    green: 'bg-green-500',
    purple: 'bg-purple-500',
    orange: 'bg-orange-500'
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-600 mb-1">{title}</p>
          <p className="text-2xl font-bold">{value}</p>
        </div>
        <div className={`${colorClasses[color]} p-3 rounded-lg`}>
          <Icon className="text-white" size={24} />
        </div>
      </div>
    </div>
  );
};

// Active Loans View
const ActiveLoansView = ({ loans, borrowers, payments, onViewLoan }) => {
  const [search, setSearch] = useState('');

  const filteredLoans = loans.filter(loan => {
    const borrower = borrowers.find(b => b.id === loan.borrower_id);
    if (!borrower) return false;
    const searchLower = search.toLowerCase();
    return borrower.first_name.toLowerCase().includes(searchLower) ||
           borrower.surname.toLowerCase().includes(searchLower) ||
           borrower.phone_number.includes(search);
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center space-x-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            placeholder="Search by name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border rounded-lg"
          />
        </div>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Borrower</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Phone</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Daily</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Balance</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredLoans.map(loan => {
              const borrower = borrowers.find(b => b.id === loan.borrower_id);
              const loanPayments = payments.filter(p => p.loan_id === loan.id);
              const paid = loanPayments.reduce((s, p) => s + parseFloat(p.amount_paid || 0), 0);
              const balance = parseFloat(loan.total_amount_repayable || loan.amount_approved) - paid;
              const isOverdue = new Date(loan.repayment_end_date) < new Date() && balance > 0;

              return (
                <tr key={loan.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => onViewLoan(loan)}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="font-medium">{borrower?.first_name} {borrower?.surname}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                    {borrower?.phone_number}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap font-medium">
                    ₦{loan.amount_approved.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    ₦{loan.daily_repayment.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap font-medium">
                    ₦{balance.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                      isOverdue ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                    }`}>
                      {isOverdue ? 'Overdue' : 'Active'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// Borrowers View
const BorrowersView = ({ borrowers, searchTerm, setSearchTerm }) => {
  const filteredBorrowers = borrowers.filter(b => {
    const search = searchTerm.toLowerCase();
    return b.first_name.toLowerCase().includes(search) ||
           b.surname.toLowerCase().includes(search) ||
           b.phone_number.includes(search);
  });

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
        <input
          type="text"
          placeholder="Search borrowers..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border rounded-lg"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredBorrowers.map(borrower => (
          <div key={borrower.id} className="bg-white rounded-lg shadow p-4">
            <div className="flex items-start space-x-3">
              <div className="bg-blue-100 rounded-full p-2">
                <User className="text-blue-600" size={24} />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold">{borrower.first_name} {borrower.surname}</h3>
                <p className="text-sm text-gray-600 flex items-center space-x-1">
                  <Phone size={14} />
                  <span>{borrower.phone_number}</span>
                </p>
                <p className="text-sm text-gray-600">{borrower.occupation}</p>
                <div className="mt-2 text-xs text-gray-500">
                  Registered: {new Date(borrower.date_registered).toLocaleDateString()}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Add Borrower Form
const AddBorrowerForm = ({ borrowers, onSave, onCancel }) => {
  const [formData, setFormData] = useState({
    surname: '', first_name: '', middle_name: '', title: '',
    date_of_birth: '', state_of_origin: '', lga: '',
    home_address: '', business_address: '', phone_number: '',
    occupation: '', monthly_income: '', marital_status: '',
    dependants: '', next_of_kin_name: '', next_of_kin_phone: '',
    guarantor_name: '', guarantor_phone: '', bvn: '',
    bank_name: '', account_name: '', account_number: ''
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newBorrower = {
      id: Date.now().toString(),
      ...formData,
      date_registered: new Date().toISOString(),
      status: 'active'
    };
    await onSave([...borrowers, newBorrower]);
    alert('Borrower added successfully!');
    onCancel();
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-xl font-semibold mb-6">Add New Borrower</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            placeholder="Surname *"
            required
            value={formData.surname}
            onChange={(e) => setFormData({...formData, surname: e.target.value})}
            className="border rounded px-3 py-2"
          />
          <input
            type="text"
            placeholder="First Name *"
            required
            value={formData.first_name}
            onChange={(e) => setFormData({...formData, first_name: e.target.value})}
            className="border rounded px-3 py-2"
          />
          <input
            type="text"
            placeholder="Middle Name"
            value={formData.middle_name}
            onChange={(e) => setFormData({...formData, middle_name: e.target.value})}
            className="border rounded px-3 py-2"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <select
            required
            value={formData.title}
            onChange={(e) => setFormData({...formData, title: e.target.value})}
            className="border rounded px-3 py-2"
          >
            <option value="">Title *</option>
            <option value="Mr">Mr</option>
            <option value="Mrs">Mrs</option>
            <option value="Miss">Miss</option>
            <option value="Dr">Dr</option>
          </select>
          <input
            type="tel"
            placeholder="Phone Number *"
            required
            value={formData.phone_number}
            onChange={(e) => setFormData({...formData, phone_number: e.target.value})}
            className="border rounded px-3 py-2"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            placeholder="Occupation *"
            required
            value={formData.occupation}
            onChange={(e) => setFormData({...formData, occupation: e.target.value})}
            className="border rounded px-3 py-2"
          />
          <input
            type="number"
            placeholder="Monthly Income"
            value={formData.monthly_income}
            onChange={(e) => setFormData({...formData, monthly_income: e.target.value})}
            className="border rounded px-3 py-2"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <select
            value={formData.marital_status}
            onChange={(e) => setFormData({...formData, marital_status: e.target.value})}
            className="border rounded px-3 py-2"
          >
            <option value="">Marital Status</option>
            <option value="Single">Single</option>
            <option value="Married">Married</option>
            <option value="Divorced">Divorced</option>
            <option value="Widowed">Widowed</option>
          </select>
          <input
            type="number"
            placeholder="Number of Dependants"
            value={formData.dependants}
            onChange={(e) => setFormData({...formData, dependants: e.target.value})}
            className="border rounded px-3 py-2"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            placeholder="Home Address *"
            required
            value={formData.home_address}
            onChange={(e) => setFormData({...formData, home_address: e.target.value})}
            className="border rounded px-3 py-2"
          />
          <input
            type="text"
            placeholder="Business Address"
            value={formData.business_address}
            onChange={(e) => setFormData({...formData, business_address: e.target.value})}
            className="border rounded px-3 py-2"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            placeholder="State of Origin"
            value={formData.state_of_origin}
            onChange={(e) => setFormData({...formData, state_of_origin: e.target.value})}
            className="border rounded px-3 py-2"
          />
          <input
            type="text"
            placeholder="LGA"
            value={formData.lga}
            onChange={(e) => setFormData({...formData, lga: e.target.value})}
            className="border rounded px-3 py-2"
          />
          <input
            type="date"
            placeholder="Date of Birth"
            value={formData.date_of_birth}
            onChange={(e) => setFormData({...formData, date_of_birth: e.target.value})}
            className="border rounded px-3 py-2"
          />
        </div>

        <div className="border-t pt-4">
          <h3 className="font-semibold mb-3">Bank Details</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              placeholder="BVN *"
              required
              maxLength="11"
              value={formData.bvn}
              onChange={(e) => setFormData({...formData, bvn: e.target.value})}
              className="border rounded px-3 py-2"
            />
            <input
              type="text"
              placeholder="Bank Name *"
              required
              value={formData.bank_name}
              onChange={(e) => setFormData({...formData, bank_name: e.target.value})}
              className="border rounded px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <input
              type="text"
              placeholder="Account Name *"
              required
              value={formData.account_name}
              onChange={(e) => setFormData({...formData, account_name: e.target.value})}
              className="border rounded px-3 py-2"
            />
            <input
              type="text"
              placeholder="Account Number *"
              required
              maxLength="10"
              value={formData.account_number}
              onChange={(e) => setFormData({...formData, account_number: e.target.value})}
              className="border rounded px-3 py-2"
            />
          </div>
        </div>

        <div className="border-t pt-4">
          <h3 className="font-semibold mb-3">Next of Kin</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              placeholder="Next of Kin Name *"
              required
              value={formData.next_of_kin_name}
              onChange={(e) => setFormData({...formData, next_of_kin_name: e.target.value})}
              className="border rounded px-3 py-2"
            />
            <input
              type="tel"
              placeholder="Next of Kin Phone *"
              required
              value={formData.next_of_kin_phone}
              onChange={(e) => setFormData({...formData, next_of_kin_phone: e.target.value})}
              className="border rounded px-3 py-2"
            />
          </div>
        </div>

        <div className="border-t pt-4">
          <h3 className="font-semibold mb-3">Guarantor Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              placeholder="Guarantor Name *"
              required
              value={formData.guarantor_name}
              onChange={(e) => setFormData({...formData, guarantor_name: e.target.value})}
              className="border rounded px-3 py-2"
            />
            <input
              type="tel"
              placeholder="Guarantor Phone *"
              required
              value={formData.guarantor_phone}
              onChange={(e) => setFormData({...formData, guarantor_phone: e.target.value})}
              className="border rounded px-3 py-2"
            />
          </div>
        </div>

        <div className="flex space-x-4 pt-4">
          <button
            type="submit"
            className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700"
          >
            Add Borrower
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};

// Disburse Loan Form
const DisburseLoanForm = ({ borrowers, loans, onSave, onCancel }) => {
  const [formData, setFormData] = useState({
    borrower_id: '',
    amount_approved: '',
    tenure_days: '30',
    disbursement_date: new Date().toISOString().split('T')[0],
    disbursed_by_staff: '',
    processing_fee: '0'
  });

  const dailyRepayment = formData.amount_approved && formData.tenure_days
    ? (parseFloat(formData.amount_approved) + parseFloat(formData.processing_fee || 0)) / parseInt(formData.tenure_days)
    : 0;

  const totalRepayable = parseFloat(formData.amount_approved || 0) + parseFloat(formData.processing_fee || 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const startDate = new Date(formData.disbursement_date);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + parseInt(formData.tenure_days));

    const newLoan = {
      id: Date.now().toString(),
      borrower_id: formData.borrower_id,
      amount_approved: parseFloat(formData.amount_approved),
      daily_repayment: dailyRepayment,
      tenure_days: parseInt(formData.tenure_days),
      disbursement_date: formData.disbursement_date,
      repayment_start_date: formData.disbursement_date,
      repayment_end_date: endDate.toISOString().split('T')[0],
      disbursed_by_staff: formData.disbursed_by_staff,
      total_amount_repayable: totalRepayable,
      status: 'active'
    };

    await onSave([...loans, newLoan]);
    alert('Loan disbursed successfully!');
    onCancel();
  };

  return (
    <div className="bg-white rounded-lg shadow p-6 max-w-2xl mx-auto">
      <h2 className="text-xl font-semibold mb-6">Disburse New Loan</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Select Borrower *</label>
          <select
            required
            value={formData.borrower_id}
            onChange={(e) => setFormData({...formData, borrower_id: e.target.value})}
            className="w-full border rounded px-3 py-2"
          >
            <option value="">-- Select Borrower --</option>
            {borrowers.map(b => (
              <option key={b.id} value={b.id}>
                {b.first_name} {b.surname} - {b.phone_number}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Loan Amount (₦) *</label>
            <input
              type="number"
              required
              min="1000"
              step="100"
              value={formData.amount_approved}
              onChange={(e) => setFormData({...formData, amount_approved: e.target.value})}
              className="w-full border rounded px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Processing Fee (₦)</label>
            <input
              type="number"
              min="0"
              step="100"
              value={formData.processing_fee}
              onChange={(e) => setFormData({...formData, processing_fee: e.target.value})}
              className="w-full border rounded px-3 py-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Tenure (Days) *</label>
            <input
              type="number"
              required
              min="1"
              value={formData.tenure_days}
              onChange={(e) => setFormData({...formData, tenure_days: e.target.value})}
              className="w-full border rounded px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Disbursement Date *</label>
            <input
              type="date"
              required
              value={formData.disbursement_date}
              onChange={(e) => setFormData({...formData, disbursement_date: e.target.value})}
              className="w-full border rounded px-3 py-2"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Disbursed By (Staff Name) *</label>
          <input
            type="text"
            required
            value={formData.disbursed_by_staff}
            onChange={(e) => setFormData({...formData, disbursed_by_staff: e.target.value})}
            className="w-full border rounded px-3 py-2"
          />
        </div>

        {formData.amount_approved && formData.tenure_days && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="font-semibold mb-2">Loan Summary</h3>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span>Principal:</span>
                <span className="font-medium">₦{parseFloat(formData.amount_approved).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>Processing Fee:</span>
                <span className="font-medium">₦{parseFloat(formData.processing_fee || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between border-t pt-1">
                <span className="font-semibold">Total Repayable:</span>
                <span className="font-semibold">₦{totalRepayable.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-blue-700">
                <span className="font-semibold">Daily Repayment:</span>
                <span className="font-semibold">₦{dailyRepayment.toLocaleString(undefined, {maximumFractionDigits: 2})}</span>
              </div>
            </div>
          </div>
        )}

        <div className="flex space-x-4 pt-4">
          <button
            type="submit"
            className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700"
          >
            Disburse Loan
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};

// Record Payment Form
const RecordPaymentForm = ({ loans, borrowers, payments, onSave, onCancel }) => {
  const [formData, setFormData] = useState({
    loan_id: '',
    amount_paid: '',
    date_paid: new Date().toISOString().split('T')[0],
    paid_by_name: '',
    payment_method: 'bank_transfer',
    remark: ''
  });

  const selectedLoan = loans.find(l => l.id === formData.loan_id);
  const borrower = selectedLoan ? borrowers.find(b => b.id === selectedLoan.borrower_id) : null;
  const loanPayments = selectedLoan ? payments.filter(p => p.loan_id === selectedLoan.id) : [];
  const totalPaid = loanPayments.reduce((sum, p) => sum + parseFloat(p.amount_paid || 0), 0);
  const balance = selectedLoan ? parseFloat(selectedLoan.total_amount_repayable || selectedLoan.amount_approved) - totalPaid : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newBalance = balance - parseFloat(formData.amount_paid);
    
    const newPayment = {
      id: Date.now().toString(),
      loan_id: formData.loan_id,
      amount_paid: parseFloat(formData.amount_paid),
      date_paid: formData.date_paid,
      paid_by_name: formData.paid_by_name,
      payment_method: formData.payment_method,
      remark: formData.remark,
      balance_remaining: Math.max(0, newBalance)
    };

    await onSave([...payments, newPayment]);
    alert('Payment recorded successfully!');
    setFormData({
      loan_id: '',
      amount_paid: '',
      date_paid: new Date().toISOString().split('T')[0],
      paid_by_name: '',
      payment_method: 'bank_transfer',
      remark: ''
    });
  };

  return (
    <div className="bg-white rounded-lg shadow p-6 max-w-2xl mx-auto">
      <h2 className="text-xl font-semibold mb-6">Record Payment</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Select Loan *</label>
          <select
            required
            value={formData.loan_id}
            onChange={(e) => setFormData({...formData, loan_id: e.target.value})}
            className="w-full border rounded px-3 py-2"
          >
            <option value="">-- Select Active Loan --</option>
            {loans.map(loan => {
              const b = borrowers.find(br => br.id === loan.borrower_id);
              return (
                <option key={loan.id} value={loan.id}>
                  {b?.first_name} {b?.surname} - ₦{loan.amount_approved.toLocaleString()}
                </option>
              );
            })}
          </select>
        </div>

        {selectedLoan && (
          <div className="bg-gray-50 border rounded-lg p-4">
            <h3 className="font-semibold mb-2">Loan Details</h3>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span>Borrower:</span>
                <span className="font-medium">{borrower?.first_name} {borrower?.surname}</span>
              </div>
              <div className="flex justify-between">
                <span>Total Repayable:</span>
                <span className="font-medium">₦{(selectedLoan.total_amount_repayable || selectedLoan.amount_approved).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>Already Paid:</span>
                <span className="font-medium">₦{totalPaid.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-blue-700 font-semibold border-t pt-1">
                <span>Balance:</span>
                <span>₦{balance.toLocaleString()}</span>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Amount Paid (₦) *</label>
            <input
              type="number"
              required
              min="1"
              max={balance}
              step="0.01"
              value={formData.amount_paid}
              onChange={(e) => setFormData({...formData, amount_paid: e.target.value})}
              className="w-full border rounded px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Date Paid *</label>
            <input
              type="date"
              required
              value={formData.date_paid}
              onChange={(e) => setFormData({...formData, date_paid: e.target.value})}
              className="w-full border rounded px-3 py-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Paid By (Name)</label>
            <input
              type="text"
              value={formData.paid_by_name}
              onChange={(e) => setFormData({...formData, paid_by_name: e.target.value})}
              className="w-full border rounded px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Payment Method *</label>
            <select
              required
              value={formData.payment_method}
              onChange={(e) => setFormData({...formData, payment_method: e.target.value})}
              className="w-full border rounded px-3 py-2"
            >
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cash">Cash</option>
              <option value="mobile_money">Mobile Money</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Remark</label>
          <textarea
            value={formData.remark}
            onChange={(e) => setFormData({...formData, remark: e.target.value})}
            className="w-full border rounded px-3 py-2"
            rows="2"
          />
        </div>

        <div className="flex space-x-4 pt-4">
          <button
            type="submit"
            className="flex-1 bg-green-600 text-white py-2 rounded-lg hover:bg-green-700"
          >
            Record Payment
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};

// Loan Detail View
const LoanDetailView = ({ loan, borrower, payments, onBack, allPayments, onSavePayments }) => {
  const [quickPayment, setQuickPayment] = useState('');
  
  const totalPaid = payments.reduce((sum, p) => sum + parseFloat(p.amount_paid || 0), 0);
  const balance = parseFloat(loan.total_amount_repayable || loan.amount_approved) - totalPaid;
  const isOverdue = new Date(loan.repayment_end_date) < new Date() && balance > 0;

  const handleQuickPayment = async () => {
    if (!quickPayment || parseFloat(quickPayment) <= 0) return;
    
    const newPayment = {
      id: Date.now().toString(),
      loan_id: loan.id,
      amount_paid: parseFloat(quickPayment),
      date_paid: new Date().toISOString().split('T')[0],
      paid_by_name: borrower.first_name,
      payment_method: 'bank_transfer',
      remark: 'Quick payment',
      balance_remaining: Math.max(0, balance - parseFloat(quickPayment))
    };

    await onSavePayments([...allPayments, newPayment]);
    setQuickPayment('');
    alert('Payment recorded!');
  };

  return (
    <div className="space-y-6">
      <button
        onClick={onBack}
        className="flex items-center space-x-2 text-blue-600 hover:text-blue-700"
      >
        <span>← Back to Loans</span>
      </button>

      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h2 className="text-2xl font-bold">{borrower?.first_name} {borrower?.surname}</h2>
            <p className="text-gray-600">{borrower?.phone_number}</p>
            <p className="text-sm text-gray-500">{borrower?.occupation}</p>
          </div>
          <span className={`px-3 py-1 text-sm font-semibold rounded-full ${
            isOverdue ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
          }`}>
            {isOverdue ? 'Overdue' : loan.status}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-blue-50 p-4 rounded-lg">
            <div className="text-sm text-gray-600">Loan Amount</div>
            <div className="text-xl font-bold">₦{loan.amount_approved.toLocaleString()}</div>
          </div>
          <div className="bg-green-50 p-4 rounded-lg">
            <div className="text-sm text-gray-600">Total Paid</div>
            <div className="text-xl font-bold">₦{totalPaid.toLocaleString()}</div>
          </div>
          <div className="bg-orange-50 p-4 rounded-lg">
            <div className="text-sm text-gray-600">Balance</div>
            <div className="text-xl font-bold">₦{balance.toLocaleString()}</div>
          </div>
          <div className="bg-purple-50 p-4 rounded-lg">
            <div className="text-sm text-gray-600">Daily Repayment</div>
            <div className="text-xl font-bold">₦{loan.daily_repayment.toLocaleString()}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div>
            <span className="text-gray-600">Disbursement:</span>
            <div className="font-medium">{new Date(loan.disbursement_date).toLocaleDateString()}</div>
          </div>
          <div>
            <span className="text-gray-600">End Date:</span>
            <div className="font-medium">{new Date(loan.repayment_end_date).toLocaleDateString()}</div>
          </div>
          <div>
            <span className="text-gray-600">Tenure:</span>
            <div className="font-medium">{loan.tenure_days} days</div>
          </div>
          <div>
            <span className="text-gray-600">Disbursed By:</span>
            <div className="font-medium">{loan.disbursed_by_staff}</div>
          </div>
        </div>
      </div>

      {balance > 0 && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="font-semibold mb-4">Quick Payment</h3>
          <div className="flex space-x-4">
            <input
              type="number"
              placeholder="Amount"
              value={quickPayment}
              onChange={(e) => setQuickPayment(e.target.value)}
              className="flex-1 border rounded px-3 py-2"
            />
            <button
              onClick={handleQuickPayment}
              className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700"
            >
              Record Payment
            </button>
          </div>
        </div>
      )}

      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b">
          <h3 className="font-semibold">Payment History ({payments.length})</h3>
        </div>
        <div className="divide-y">
          {payments.length === 0 ? (
            <div className="p-6 text-center text-gray-500">No payments recorded yet</div>
          ) : (
            payments.sort((a, b) => new Date(b.date_paid) - new Date(a.date_paid)).map(payment => (
              <div key={payment.id} className="p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-medium">₦{payment.amount_paid.toLocaleString()}</div>
                    <div className="text-sm text-gray-600">
                      {new Date(payment.date_paid).toLocaleDateString()}
                    </div>
                    {payment.paid_by_name && (
                      <div className="text-sm text-gray-500">Paid by: {payment.paid_by_name}</div>
                    )}
                    {payment.remark && (
                      <div className="text-sm text-gray-500">{payment.remark}</div>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-gray-600">Balance After</div>
                    <div className="font-medium">₦{payment.balance_remaining.toLocaleString()}</div>
                    <div className="text-xs text-gray-500 capitalize">{payment.payment_method}</div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="font-semibold mb-4">Borrower Contact Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-600">Phone:</span>
            <div className="font-medium">{borrower?.phone_number}</div>
          </div>
          <div>
            <span className="text-gray-600">Address:</span>
            <div className="font-medium">{borrower?.home_address}</div>
          </div>
          <div>
            <span className="text-gray-600">Guarantor:</span>
            <div className="font-medium">{borrower?.guarantor_name}</div>
          </div>
          <div>
            <span className="text-gray-600">Guarantor Phone:</span>
            <div className="font-medium">{borrower?.guarantor_phone}</div>
          </div>
          <div>
            <span className="text-gray-600">Bank:</span>
            <div className="font-medium">{borrower?.bank_name} - {borrower?.account_number}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MicroLoanDashboard;