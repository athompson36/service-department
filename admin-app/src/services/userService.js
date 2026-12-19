/**
 * User Service
 * Manages user accounts and multi-user support
 * Note: This is a basic structure. Full implementation would require backend support.
 */

import logger from './logger';

const log = logger.withContext('UserService');
const USERS_KEY = 'admin_users';
const CURRENT_USER_KEY = 'admin_current_user';

export const userService = {
  /**
   * Get current user
   */
  getCurrentUser() {
    try {
      const userId = localStorage.getItem(CURRENT_USER_KEY);
      if (!userId) return null;
      
      const users = this.getUsers();
      return users.find(u => u.id === userId) || null;
    } catch {
      return null;
    }
  },

  /**
   * Set current user
   */
  setCurrentUser(userId) {
    try {
      localStorage.setItem(CURRENT_USER_KEY, userId);
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Get all users
   */
  getUsers() {
    try {
      const users = localStorage.getItem(USERS_KEY);
      return users ? JSON.parse(users) : [];
    } catch {
      return [];
    }
  },

  /**
   * Add user
   */
  addUser(user) {
    try {
      const users = this.getUsers();
      const newUser = {
        id: `user-${Date.now()}`,
        name: user.name || 'User',
        email: user.email || '',
        role: user.role || 'admin',
        apiKey: user.apiKey || '',
        createdAt: new Date().toISOString(),
        ...user,
      };
      users.push(newUser);
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
      return newUser;
    } catch (error) {
      log.error('Error adding user', error);
      return null;
    }
  },

  /**
   * Update user
   */
  updateUser(userId, updates) {
    try {
      const users = this.getUsers();
      const index = users.findIndex(u => u.id === userId);
      if (index >= 0) {
        users[index] = { ...users[index], ...updates };
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
        return users[index];
      }
      return null;
    } catch (error) {
      log.error('Error updating user', error);
      return null;
    }
  },

  /**
   * Delete user
   */
  deleteUser(userId) {
    try {
      const users = this.getUsers().filter(u => u.id !== userId);
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
      
      // If deleted user was current, clear current user
      const currentUserId = localStorage.getItem(CURRENT_USER_KEY);
      if (currentUserId === userId) {
        localStorage.removeItem(CURRENT_USER_KEY);
      }
      
      return true;
    } catch (error) {
      log.error('Error deleting user', error);
      return false;
    }
  },

  /**
   * Get user by ID
   */
  getUserById(userId) {
    const users = this.getUsers();
    return users.find(u => u.id === userId) || null;
  },
};






