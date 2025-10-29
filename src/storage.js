// Simple localStorage wrapper that mimics window.storage API
const storage = {
  async get(key) {
    try {
      const value = localStorage.getItem(key);
      if (value === null) {
        throw new Error('Key not found');
      }
      return { key, value, shared: false };
    } catch (error) {
      throw error;
    }
  },

  async set(key, value) {
    try {
      localStorage.setItem(key, value);
      return { key, value, shared: false };
    } catch (error) {
      console.error('Storage error:', error);
      return null;
    }
  },

  async delete(key) {
    try {
      localStorage.removeItem(key);
      return { key, deleted: true, shared: false };
    } catch (error) {
      return null;
    }
  },

  async list(prefix = '') {
    try {
      const keys = Object.keys(localStorage).filter(k => k.startsWith(prefix));
      return { keys, prefix, shared: false };
    } catch (error) {
      return null;
    }
  }
};

// Attach to window
window.storage = storage;

export default storage;