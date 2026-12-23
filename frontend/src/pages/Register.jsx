import { useEffect } from "react";
import { Link } from "react-router-dom";
import Form from "../components/Form";
import { ACCESS_TOKEN, REFRESH_TOKEN } from "../constants";
import "../styles/Login.css";

function Register() {
  useEffect(() => {
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);
  }, []);

  return (
    <div className="login-container">
      <Form route="/api/user/register/" method="register" />
      <p className="login-link-container">
        Have an account? <Link to="/login">login here</Link>
      </p>
    </div>
  );
}

export default Register;
