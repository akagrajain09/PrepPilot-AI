import { useState } from 'react'
import "../auth.form.scss"
import { useNavigate,Link} from 'react-router'
import {useAuth} from '../hooks/useAuth'

const Login = () => {


  const {loading, error, handleLogin} = useAuth()
  const navigate = useNavigate()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")

  const handlesubmit= async (e)=>{
    e.preventDefault()
    if (await handleLogin({email,password})) navigate('/', {replace: true})
  }


  return (
    <main>
      <div className="form-container"> 
        <h1>Login</h1>

        <form onSubmit={handlesubmit}>
          <div className="input-group">
            <label htmlFor='email'>Email</label>

            <input onChange={(e)=>{setEmail(e.target.value)}} type="email" id="email" name='email' placeholder ='Enter email address'/>
          </div>
          <div className="input-group">
            <label htmlFor='password'>Password</label>
            <input onChange={(e)=>{setPassword(e.target.value)}} type="password" id="password" name='password' placeholder ='Enter password'/>
          </div>

          {error && <p role="alert">{error}</p>}
          <button disabled={loading} className='button primary-button'>{loading ? 'Signing in…' : 'Login'}</button>

        </form>

        <p>Don't have an account?<Link to={"/register"}>Register</Link></p>
      </div>
    </main>
  )
}

export default Login
