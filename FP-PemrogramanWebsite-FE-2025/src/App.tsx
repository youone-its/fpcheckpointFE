import { Routes, Route } from "react-router-dom";
import HomePage from "./pages/HomePage";
import Register from "./pages/Register";
import Sandbox from "./pages/Sandbox";
import Login from "./pages/Login";
import ProfilePage from "./pages/ProfilePage";
import MyProjectsPage from "./pages/MyProjectsPage";
import CreateQuiz from "./pages/CreateQuiz";
import CreateProject from "./pages/CreateProject";
import EditQuiz from "./pages/EditQuiz";
import Quiz from "./pages/Quiz";
import ProtectedRoute from "./routes/ProtectedRoutes";

import CreateRankOrder from "./pages/rank-order/CreateRankOrder";
import PlayRankOrder from "./pages/rank-order/PlayRankOrder";
import EditRankOrder from "./pages/rank-order/EditRankOrder";

function App() {
  return (
    <>
      <Routes>
        {/* Public Routes - Accessible without login */}
        <Route path="/" element={<HomePage />} />
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        <Route path="/sandbox" element={<Sandbox />} />
        
        {/* Public Play Routes - Anyone can play published games */}
        <Route path="/quiz/play/:id" element={<Quiz />} />
        <Route path="/rank-order/play/:id" element={<PlayRankOrder />} />

        {/* Protected Routes - Require authentication */}
        <Route element={<ProtectedRoute />}>
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/my-projects" element={<MyProjectsPage />} />
          <Route path="/create-projects" element={<CreateProject />} />
          
          {/* Quiz Protected Routes */}
          <Route path="/create-quiz" element={<CreateQuiz />} />
          <Route path="/quiz/edit/:id" element={<EditQuiz />} />
          
          {/* Rank Order Protected Routes */}
          <Route path="/create-rank-order" element={<CreateRankOrder />} />
          <Route path="/rank-order/edit/:id" element={<EditRankOrder />} />
        </Route>
      </Routes>
    </>
  );
}

export default App;