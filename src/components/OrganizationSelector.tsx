import React, { useState, useEffect } from "react";
import { FiUsers, FiPlus, FiCheck, FiChevronDown } from "react-icons/fi";
import { useAuth } from "./AuthProvider";
import { organizationService } from "../services/organizationService";
import type { Organization } from "../types";

interface OrganizationSelectorProps {
  onOrganizationChange?: (orgId: string) => void;
}

const OrganizationSelector: React.FC<OrganizationSelectorProps> = ({
  onOrganizationChange,
}) => {
  const { user } = useAuth();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [currentOrgId, setCurrentOrgId] = useState<string>("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;

    const unsubscribe = organizationService.subscribeToUserOrganizations(
      user.uid,
      (orgs) => {
        setOrganizations(orgs);

        const savedOrgId = localStorage.getItem(`currentOrg_${user.uid}`);
        if (savedOrgId && orgs.some((org) => org.id === savedOrgId)) {
          setCurrentOrgId(savedOrgId);
        } else if (orgs.length > 0) {
          setCurrentOrgId(orgs[0].id);
          localStorage.setItem(`currentOrg_${user.uid}`, orgs[0].id);
        }
      },
    );

    return () => unsubscribe();
  }, [user]);

  const handleOrganizationChange = async (orgId: string) => {
    setCurrentOrgId(orgId);
    localStorage.setItem(`currentOrg_${user?.uid}`, orgId);
    setShowDropdown(false);

    if (user) {
      await organizationService.switchOrganization(user.uid, orgId);
    }

    if (onOrganizationChange) {
      onOrganizationChange(orgId);
    }

    // Refresh the page to update all data
    window.location.reload();
  };

  const handleCreateOrganization = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrgName.trim() || !user) return;

    setLoading(true);
    try {
      const orgId = await organizationService.createOrganization(
        newOrgName,
        user.uid,
        user.email || "",
      );

      setNewOrgName("");
      setShowCreateModal(false);
      await handleOrganizationChange(orgId);
    } catch (error) {
      console.error("Error creating organization:", error);
    } finally {
      setLoading(false);
    }
  };

  const currentOrg = organizations.find((org) => org.id === currentOrgId);

  if (!user || organizations.length === 0) return null;

  return (
    <>
      <div className="relative">
        <button
          onClick={() => setShowDropdown(!showDropdown)}
          className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
        >
          <FiUsers className="text-gray-600" />
          <span className="font-medium text-gray-900">
            {currentOrg?.name || "Select Organization"}
          </span>
          <FiChevronDown className="text-gray-500" />
        </button>

        {showDropdown && (
          <div className="absolute top-full left-0 mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 z-50">
            <div className="p-2">
              <div className="px-3 py-2 text-xs font-semibold text-gray-500 uppercase">
                Your Organizations
              </div>
              {organizations.map((org) => (
                <button
                  key={org.id}
                  onClick={() => handleOrganizationChange(org.id)}
                  className="w-full flex items-center justify-between px-3 py-2 text-left rounded-lg hover:bg-gray-50"
                >
                  <span className="text-gray-900">{org.name}</span>
                  {org.id === currentOrgId && (
                    <FiCheck className="text-blue-600" />
                  )}
                </button>
              ))}

              <div className="border-t border-gray-200 my-2" />

              <button
                onClick={() => {
                  setShowDropdown(false);
                  setShowCreateModal(true);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-left text-blue-600 hover:bg-blue-50 rounded-lg"
              >
                <FiPlus />
                <span>Create New Organization</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create Organization Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg w-full max-w-md">
            <div className="p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">
                Create New Organization
              </h2>

              <form onSubmit={handleCreateOrganization}>
                <input
                  type="text"
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                  placeholder="Organization name"
                  className="w-full p-3 border border-gray-300 rounded-lg mb-4 focus:ring-2 focus:ring-blue-500"
                  autoFocus
                />

                <div className="flex gap-3">
                  <button
                    type="submit"
                    disabled={loading || !newOrgName.trim()}
                    className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                  >
                    {loading ? "Creating..." : "Create"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="flex-1 bg-gray-100 text-gray-700 py-2 rounded-lg hover:bg-gray-200"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default OrganizationSelector;
