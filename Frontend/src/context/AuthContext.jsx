import { createContext,useState,useContext,useEffect, Children } from "react";


const AuthContext = createContext();


export const AuthProvider = ({ children }) => {

    const [user, setUser] = useState(null);
    const [loading,setLoading] = useState(true);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if(storedUser){
            setUser(JSON.parse(storedUser))
        }
        setLoading(false)
    },[])

    const login = (userData, token) => {
        const authToken = token || userData?.token;
        const userObj = { ...userData, token: authToken };
        setUser(userObj);
        localStorage.setItem('user', JSON.stringify(userObj));
        if (authToken) {
            localStorage.setItem('token', authToken);
        }
    };

    const logout = () => {
        setUser(null);
        localStorage.removeItem('user');
        localStorage.removeItem('token');
    };

    return (
    <AuthContext.Provider value={{ user, setUser, loading, login, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );

}


export const useAuth = () => useContext(AuthContext);