import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import LoginForm from './features/auth/component/LoginForm';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <main style={{ 
          minHeight: '100vh', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center', 
          padding: '20px' 
        }}>
          <LoginForm />
        </main>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
