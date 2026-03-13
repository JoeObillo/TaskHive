import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "./AuthProvider";
import { organizationService } from "../services/organizationService";
import { FiLoader, FiCheckCircle, FiXCircle } from "react-icons/fi";

const JoinPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const invitationCode = searchParams.get("code");

  useEffect(() => {
    const acceptInvitation = async () => {
      console.log("🔍 Join page loaded", { invitationCode, user, authLoading });

      if (!invitationCode) {
        setError("No invitation code provided");
        setLoading(false);
        return;
      }

      if (authLoading) {
        console.log("⏳ Auth still loading...");
        return; // Wait for auth to load
      }

      if (!user) {
        console.log("👤 No user, redirecting to login");
        // Store the invitation code in localStorage temporarily
        localStorage.setItem("pendingInvitation", invitationCode);
        navigate(`/login?redirect=/join?code=${invitationCode}`);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        console.log("🎯 Accepting invitation for user:", user.uid);
        await organizationService.acceptInvitation(invitationCode, user.uid);

        setSuccess(true);
        console.log("✅ Successfully joined!");

        // Clear any pending invitation
        localStorage.removeItem("pendingInvitation");

        // Redirect to homepage after 2 seconds with hard reload
        setTimeout(() => {
          window.location.href = "/"; // Force a hard reload to refresh all data
        }, 2000);
      } catch (err: any) {
        console.error("❌ Failed to accept invitation:", err);
        setError(err.message || "Failed to accept invitation");
      } finally {
        setLoading(false);
      }
    };

    acceptInvitation();
  }, [invitationCode, user, authLoading, navigate]);

  // Check for pending invitation on login
  useEffect(() => {
    if (user && !invitationCode) {
      const pendingCode = localStorage.getItem("pendingInvitation");
      if (pendingCode) {
        console.log("📦 Found pending invitation:", pendingCode);
        navigate(`/join?code=${pendingCode}`);
      }
    }
  }, [user, invitationCode, navigate]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-lg max-w-md w-full p-8">
          <div className="text-center">
            <FiLoader className="w-12 h-12 text-blue-600 animate-spin mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              Loading...
            </h2>
            <p className="text-gray-600">Please wait while we set things up.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-lg max-w-md w-full p-8">
        {loading && (
          <div className="text-center">
            <FiLoader className="w-12 h-12 text-blue-600 animate-spin mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              Joining Organization...
            </h2>
            <p className="text-gray-600">
              Please wait while we add you to the organization.
            </p>
          </div>
        )}

        {success && (
          <div className="text-center">
            <FiCheckCircle className="w-12 h-12 text-green-600 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              Successfully Joined! 🎉
            </h2>
            <p className="text-gray-600 mb-4">
              You have been added to the organization. Redirecting to
              homepage...
            </p>
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          </div>
        )}

        {error && (
          <div className="text-center">
            <FiXCircle className="w-12 h-12 text-red-600 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              Failed to Join
            </h2>
            <p className="text-red-600 mb-4">{error}</p>
            <button
              onClick={() => navigate("/")}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700"
            >
              Go to Homepage
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default JoinPage;
