import React, { createContext, useState } from 'react';


export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  

  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem('watchtogether_user');
    return savedUser ? JSON.parse(savedUser) : null;
  });

  const [isLoading, setIsLoading] = useState(false);

  const isAuthenticated = !!user;

  return (
    <AuthContext.Provider value={{ user, setUser, isLoading, setIsLoading, isAuthenticated }}>
      {children}
    </AuthContext.Provider>
  );
}; 
