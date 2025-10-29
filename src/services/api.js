const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

class ApiService {
  async request(endpoint, options = {}) {
    const url = `${API_URL}${endpoint}`;
    const config = {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    };

    try {
      const response = await fetch(url, config);
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Request failed');
      }

      return await response.json();
    } catch (error) {
      console.error('API Error:', error);
      throw error;
    }
  }

  // Borrowers
  async getBorrowers() {
    return this.request('/api/borrowers');
  }

  async getBorrower(id) {
    return this.request(`/api/borrowers/${id}`);
  }

  async createBorrower(data) {
    return this.request('/api/borrowers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateBorrower(id, data) {
    return this.request(`/api/borrowers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async searchBorrowers(term) {
    return this.request(`/api/borrowers/search/${term}`);
  }

  // Loans
  async getLoans(status = null) {
    const query = status ? `?status=${status}` : '';
    return this.request(`/api/loans${query}`);
  }

  async getLoan(id) {
    return this.request(`/api/loans/${id}`);
  }

  async disburseLoan(data) {
    return this.request('/api/loans', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateLoanStatus(id, status) {
    return this.request(`/api/loans/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  async getOverdueLoans() {
    return this.request('/api/loans/overdue/list');
  }

  // Payments
  async getPayments(loanId = null, date = null) {
    let query = [];
    if (loanId) query.push(`loan_id=${loanId}`);
    if (date) query.push(`date=${date}`);
    const queryString = query.length ? `?${query.join('&')}` : '';
    return this.request(`/api/payments${queryString}`);
  }

  async getPaymentsForLoan(loanId) {
    return this.request(`/api/payments/loan/${loanId}`);
  }

  async recordPayment(data) {
    return this.request('/api/payments', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getTodayPayments() {
    return this.request('/api/payments/today');
  }

  // Reports
  async getDashboardStats() {
    return this.request('/api/reports/dashboard');
  }

  async getMonthlyReport(month, year) {
    const query = month && year ? `?month=${month}&year=${year}` : '';
    return this.request(`/api/reports/monthly${query}`);
  }
}

export default new ApiService();