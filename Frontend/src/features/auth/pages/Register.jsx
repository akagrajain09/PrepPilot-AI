import {useState} from 'react'
import { useNavigate,Link} from 'react-router'
import { useAuth } from '../hooks/useAuth'


function Register() {

  const navigate = useNavigate()
  const [username, setUsername]= useState("")
  const [email, setEmail]= useState("")
  const [password, setPassword]=useState("")

  const {loading, error, handleRegister} = useAuth()

  const handlesubmit= async (e)=>{
    e.preventDefault()
    if (await handleRegister({username,email,password})) navigate('/', {replace: true})
  }

  return (
    <main>
      <div className="form-container"> 
        <h1>Register</h1>

        <form onSubmit={handlesubmit}>
          <div className="input-group">
            <label htmlFor='username'>Username</label>
            <input onChange={(e)=>{setUsername(e.target.value)}} type="text" id="username" name='username' placeholder ='Enter Username'/>
          </div>
          <div className="input-group">
            <label htmlFor='email'>Email</label>
            <input onChange={(e)=>{setEmail(e.target.value)}} type="email" id="email" name='email' placeholder ='Enter email address'/>
          </div>
          <div className="input-group">
            <label htmlFor='password'>Password</label>
            <input onChange={(e)=>{setPassword(e.target.value)}} type="password" id="password" name='password' placeholder ='Enter password'/>
          </div>

          {error && <p role="alert">{error}</p>}
          <button disabled={loading} className='button primary-button'>{loading ? 'Registering…' : 'Register'}</button>

        </form>

        <p>Already have an account?<Link to={"/login"}>Login</Link></p>
      </div>
    </main>
  )
}

export default Register
