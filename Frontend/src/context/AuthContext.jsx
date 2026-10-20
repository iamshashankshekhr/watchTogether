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

    const login = (userData)=>{
        setUser(userData);
        localStorage.setItem('user',JSON.stringify(userData))
    }

    const logout = () =>{
        setUser(null);
        localStorage.removeItem('user');
    }

    return (
    <AuthContext.Provider value={{ user, setUser, loading, login, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );

}


export const useAuth = () => useContext(AuthContext);