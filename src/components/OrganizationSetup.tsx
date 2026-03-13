import React, { useState, useEffect } from "react";
import { FiUsers, FiPlus, FiLogIn } from "react-icons/fi";
import { useAuth } from "./AuthProvider";
import { organizationService } from "../services/organizationService";
import type { Organization } from "../types";

interface OrganizationSetupProps {
  onComplete: () => void;
}

const OrganizationSetup: React.FC<OrganizationSetupProps> = ({
  onComplete,
}) => {
  const { user } = useAuth();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showJoinForm, setShowJoinForm] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [invitationCode, setInvitationCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    loadOrganizations();
  }, [user]);

  const loadOrganizations = async () => {
    if (!user) return;
    const orgs = await organizationService.getUserOrganizations(user.uid);
    setOrganizations(orgs);

    if (orgs.length > 0) {
      onComplete();
    }
  };

  const handleCreateOrganization = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrgName.trim() || !user) return;

    setLoading(true);
    setError("");

    try {
      await organizationService.createOrganization(
        newOrgName,
        user.uid,
        user.email || "",
      );

      setNewOrgName("");
      setShowCreateForm(false);
      await loadOrganizations();
    } catch (error) {
      setError("Failed to create organization");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleJoinOrganization = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invitationCode.trim() || !user) return;

    setLoading(true);
    setError("");

    try {
      await organizationService.acceptInvitation(invitationCode, user.uid);

      setInvitationCode("");
      setShowJoinForm(false);
      await loadOrganizations();
    } catch (error) {
      setError("Invalid invitation code");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const selectOrganization = async (orgId: string) => {
    if (!user) return;

    await organizationService.switchOrganization(user.uid, orgId);
    onComplete();
  };

  if (organizations.length > 0) {
    return (
      <div className="p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          Select an Organization
        </h2>
        <div className="space-y-3">
          {organizations.map((org) => (
            <button
              key={org.id}
              onClick={() => selectOrganization(org.id)}
              className="w-full flex items-center justify-between p-4 bg-white border border-gray-200 rounded-lg hover:border-blue-500 hover:shadow-sm transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <FiUsers className="text-blue-600" />
                </div>
                <div className="text-left">
                  <p className="font-medium text-gray-900">{org.name}</p>
                  <p className="text-sm text-gray-500">
                    {org.memberIds.length} members
                  </p>
                </div>
              </div>
              <span className="text-blue-600 hover:text-blue-800 text-sm font-medium">
                Select →
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <h2 className="text-xl font-semibold text-gray-900 mb-6">
        Welcome to TaskHive! 🎉
      </h2>

      {!showCreateForm && !showJoinForm ? (
        <div className="space-y-4">
          <p className="text-gray-600 mb-6">
            To get started, create a new organization or join an existing one.
          </p>

          <button
            onClick={() => setShowCreateForm(true)}
            className="w-full flex items-center gap-3 p-4 bg-blue-50 border-2 border-blue-200 rounded-lg hover:bg-blue-100 transition-colors"
          >
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
              <FiPlus className="text-white" />
            </div>
            <div className="text-left">
              <p className="font-medium text-gray-900">
                Create New Organization
              </p>
              <p className="text-sm text-gray-600">
                Start fresh with your own workspace
              </p>
            </div>
          </button>

          <button
            onClick={() => setShowJoinForm(true)}
            className="w-full flex items-center gap-3 p-4 bg-green-50 border-2 border-green-200 rounded-lg hover:bg-green-100 transition-colors"
          >
            <div className="w-10 h-10 bg-green-600 rounded-lg flex items-center justify-center">
              <FiLogIn className="text-white" />
            </div>
            <div className="text-left">
              <p className="font-medium text-gray-900">
                Join Existing Organization
              </p>
              <p className="text-sm text-gray-600">
                Use an invitation code to join
              </p>
            </div>
          </button>
        </div>
      ) : showCreateForm ? (
        <form onSubmit={handleCreateOrganization} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Organization Name
            </label>
            <input
              type="text"
              value={newOrgName}
              onChange={(e) => setNewOrgName(e.target.value)}
              placeholder="e.g., Acme Inc."
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={loading || !newOrgName.trim()}
              className="flex-1 bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "Creating..." : "Create Organization"}
            </button>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-lg hover:bg-gray-200"
            >
              Back
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleJoinOrganization} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Invitation Code
            </label>
            <input
              type="text"
              value={invitationCode}
              onChange={(e) => setInvitationCode(e.target.value)}
              placeholder="Enter invitation code"
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={loading || !invitationCode.trim()}
              className="flex-1 bg-green-600 text-white py-3 rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              {loading ? "Joining..." : "Join Organization"}
            </button>
            <button
              type="button"
              onClick={() => setShowJoinForm(false)}
              className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-lg hover:bg-gray-200"
            >
              Back
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default OrganizationSetup;
