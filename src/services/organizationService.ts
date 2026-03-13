import {
  organizationsCollection,
  usersCollection,
  invitationsCollection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  getDoc,
  setDoc,
  query,
  where,
} from "../firebase";
import type { Organization, UserProfile, Invitation } from "../types";

export const organizationService = {
  // Create a new organization
  async createOrganization(
    name: string,
    ownerId: string,
    ownerEmail: string,
  ): Promise<string> {
    try {
      const now = new Date().toISOString();
      console.log("🏢 Creating organization:", { name, ownerId, ownerEmail });

      // Create the organization
      const orgRef = await addDoc(organizationsCollection, {
        name,
        ownerId,
        memberIds: [ownerId],
        createdAt: now,
        updatedAt: now,
        settings: {
          allowGuestInvites: true,
          defaultBoardVisibility: "org",
        },
      });

      console.log("✅ Organization created with ID:", orgRef.id);

      // Update user's profile with organization
      const userProfileRef = doc(usersCollection, ownerId);
      const userProfile = await getDoc(userProfileRef);

      if (userProfile.exists()) {
        const userData = userProfile.data();
        const currentOrgIds = userData.organizationIds || [];

        await updateDoc(userProfileRef, {
          organizationIds: [...currentOrgIds, orgRef.id],
          currentOrganizationId: orgRef.id,
          updatedAt: now,
        });

        console.log("✅ Updated existing user profile with new organization");
      } else {
        // Create user profile if it doesn't exist
        await setDoc(userProfileRef, {
          uid: ownerId,
          email: ownerEmail,
          displayName: ownerEmail.split("@")[0],
          organizationIds: [orgRef.id],
          currentOrganizationId: orgRef.id,
          role: "admin",
          createdAt: now,
          updatedAt: now,
        });

        console.log("✅ Created new user profile with organization");
      }

      // Save to localStorage for immediate use
      localStorage.setItem(`currentOrg_${ownerId}`, orgRef.id);

      return orgRef.id;
    } catch (error) {
      console.error("Error creating organization:", error);
      throw error;
    }
  },

  // Get user's organizations
  async getUserOrganizations(userId: string): Promise<Organization[]> {
    try {
      console.log("🔍 Getting organizations for user:", userId);

      const userProfileRef = doc(usersCollection, userId);
      const userProfile = await getDoc(userProfileRef);

      if (!userProfile.exists()) {
        console.log("👤 User profile not found");
        return [];
      }

      const userData = userProfile.data();
      const organizationIds = userData.organizationIds || [];
      console.log("📋 User organization IDs:", organizationIds);

      if (organizationIds.length === 0) {
        return [];
      }

      const organizations: Organization[] = [];

      for (const orgId of organizationIds) {
        const orgRef = doc(organizationsCollection, orgId);
        const orgDoc = await getDoc(orgRef);
        if (orgDoc.exists()) {
          organizations.push({
            id: orgDoc.id,
            ...orgDoc.data(),
          } as Organization);
          console.log("✅ Found organization:", orgDoc.data().name);
        } else {
          console.log("⚠️ Organization not found:", orgId);
        }
      }

      console.log("🎯 Returning organizations:", organizations.length);
      return organizations;
    } catch (error) {
      console.error("Error getting user organizations:", error);
      throw error;
    }
  },

  // Subscribe to user's organizations
  subscribeToUserOrganizations(
    userId: string,
    callback: (organizations: Organization[]) => void,
  ) {
    console.log("📡 Setting up organization subscription for user:", userId);

    const userProfileRef = doc(usersCollection, userId);

    return onSnapshot(userProfileRef, async (userDoc) => {
      console.log("📢 User profile updated");

      if (!userDoc.exists()) {
        console.log("👤 User profile doesn't exist");
        callback([]);
        return;
      }

      const userData = userDoc.data();
      const organizationIds = userData.organizationIds || [];
      console.log("📋 User organization IDs from snapshot:", organizationIds);

      if (organizationIds.length === 0) {
        callback([]);
        return;
      }

      const organizations: Organization[] = [];

      for (const orgId of organizationIds) {
        const orgRef = doc(organizationsCollection, orgId);
        const orgDoc = await getDoc(orgRef);
        if (orgDoc.exists()) {
          organizations.push({
            id: orgDoc.id,
            ...orgDoc.data(),
          } as Organization);
        }
      }

      console.log(
        "🎯 Returning organizations from subscription:",
        organizations.length,
      );
      callback(organizations);
    });
  },

  // Switch current organization
  async switchOrganization(
    userId: string,
    organizationId: string,
  ): Promise<void> {
    try {
      console.log("🔄 Switching user to organization:", organizationId);

      const userProfileRef = doc(usersCollection, userId);

      // First verify the user is a member of this organization
      const userDoc = await getDoc(userProfileRef);
      if (!userDoc.exists()) {
        throw new Error("User profile not found");
      }

      const userData = userDoc.data();
      const organizationIds = userData.organizationIds || [];

      if (!organizationIds.includes(organizationId)) {
        throw new Error("User is not a member of this organization");
      }

      // Update the user's current organization
      await updateDoc(userProfileRef, {
        currentOrganizationId: organizationId,
        updatedAt: new Date().toISOString(),
      });

      // Also update localStorage
      localStorage.setItem(`currentOrg_${userId}`, organizationId);

      console.log("✅ User switched to organization:", organizationId);
    } catch (error) {
      console.error("Error switching organization:", error);
      throw error;
    }
  },

  // Add member to organization
  async addMember(
    organizationId: string,
    userId: string,
    role: "member" | "guest" = "member",
  ): Promise<void> {
    try {
      console.log("👥 Adding member to organization:", {
        organizationId,
        userId,
        role,
      });

      const orgRef = doc(organizationsCollection, organizationId);
      const orgDoc = await getDoc(orgRef);

      if (!orgDoc.exists()) {
        throw new Error("Organization not found");
      }

      const orgData = orgDoc.data();

      // Check if user is already a member
      if (orgData.memberIds && orgData.memberIds.includes(userId)) {
        console.log("👤 User is already a member of this organization");
        return;
      }

      // Add user to organization members
      await updateDoc(orgRef, {
        memberIds: [...new Set([...(orgData.memberIds || []), userId])],
        updatedAt: new Date().toISOString(),
      });

      console.log("✅ User added to organization members");

      // Update user's profile
      const userProfileRef = doc(usersCollection, userId);
      const userProfile = await getDoc(userProfileRef);

      if (userProfile.exists()) {
        const userData = userProfile.data();
        const currentOrgIds = userData.organizationIds || [];

        await updateDoc(userProfileRef, {
          organizationIds: [...new Set([...currentOrgIds, organizationId])],
          role: userData.role || role,
          updatedAt: new Date().toISOString(),
        });

        console.log("✅ Updated existing user profile");
      } else {
        // This should not happen normally, but just in case
        console.log("⚠️ User profile not found, creating one");
        await setDoc(userProfileRef, {
          uid: userId,
          email: `${userId}@temp.com`, // This is a fallback
          displayName: "User",
          organizationIds: [organizationId],
          currentOrganizationId: organizationId,
          role: role,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
    } catch (error) {
      console.error("Error adding member to organization:", error);
      throw error;
    }
  },

  // Create invitation
  async createInvitation(
    email: string,
    organizationId: string,
    invitedBy: string,
    role: "member" | "guest" = "member",
  ): Promise<string> {
    try {
      console.log("📨 Creating invitation:", {
        email,
        organizationId,
        invitedBy,
        role,
      });

      const now = new Date().toISOString();
      const expiresAt = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
      ).toISOString();

      // Check if there's already a pending invitation for this email
      const invitationsQuery = query(
        invitationsCollection,
        where("email", "==", email),
        where("organizationId", "==", organizationId),
        where("status", "==", "pending"),
      );

      const existingInvitations = await getDocs(invitationsQuery);

      if (!existingInvitations.empty) {
        // Return the existing invitation ID
        const existingInvitation = existingInvitations.docs[0];
        console.log("📋 Using existing invitation:", existingInvitation.id);
        return existingInvitation.id;
      }

      const invitationRef = await addDoc(invitationsCollection, {
        email,
        organizationId,
        invitedBy,
        role,
        status: "pending",
        createdAt: now,
        expiresAt,
      });

      console.log("✅ Invitation created with ID:", invitationRef.id);
      return invitationRef.id;
    } catch (error) {
      console.error("Error creating invitation:", error);
      throw error;
    }
  },

  // Get invitation by code
  async getInvitation(invitationId: string): Promise<Invitation | null> {
    try {
      console.log("🔍 Getting invitation:", invitationId);

      const invitationRef = doc(invitationsCollection, invitationId);
      const invitationDoc = await getDoc(invitationRef);

      if (!invitationDoc.exists()) {
        console.log("❌ Invitation not found");
        return null;
      }

      const invitation = {
        id: invitationDoc.id,
        ...invitationDoc.data(),
      } as Invitation;

      console.log("✅ Invitation found:", invitation);
      return invitation;
    } catch (error) {
      console.error("Error getting invitation:", error);
      throw error;
    }
  },

  // Accept invitation
  async acceptInvitation(invitationId: string, userId: string): Promise<void> {
    try {
      console.log(
        "🔍 Accepting invitation:",
        invitationId,
        "for user:",
        userId,
      );

      const invitationRef = doc(invitationsCollection, invitationId);
      const invitationDoc = await getDoc(invitationRef);

      if (!invitationDoc.exists()) {
        throw new Error("Invitation not found");
      }

      const invitation = invitationDoc.data();
      console.log("📨 Invitation data:", invitation);

      // Check if invitation is still pending
      if (invitation.status !== "pending") {
        throw new Error("Invitation is no longer valid");
      }

      // Check if invitation has expired
      if (new Date(invitation.expiresAt) < new Date()) {
        throw new Error("Invitation has expired");
      }

      // Add user to organization
      await this.addMember(invitation.organizationId, userId, invitation.role);

      // Update invitation status
      await updateDoc(invitationRef, {
        status: "accepted",
        acceptedAt: new Date().toISOString(),
        acceptedBy: userId,
      });

      // Set the current organization for the user
      const userProfileRef = doc(usersCollection, userId);
      await updateDoc(userProfileRef, {
        currentOrganizationId: invitation.organizationId,
        updatedAt: new Date().toISOString(),
      });

      // Also set it in localStorage for immediate use
      localStorage.setItem(`currentOrg_${userId}`, invitation.organizationId);

      // Get the organization to verify
      const orgRef = doc(organizationsCollection, invitation.organizationId);
      const orgDoc = await getDoc(orgRef);
      if (orgDoc.exists()) {
        console.log("✅ Successfully joined organization:", orgDoc.data().name);
      }

      console.log("🎉 User successfully joined organization!");
    } catch (error) {
      console.error("Error accepting invitation:", error);
      throw error;
    }
  },

  // Get organization members
  async getOrganizationMembers(organizationId: string): Promise<UserProfile[]> {
    try {
      console.log("👥 Getting members for organization:", organizationId);

      const orgRef = doc(organizationsCollection, organizationId);
      const orgDoc = await getDoc(orgRef);

      if (!orgDoc.exists()) {
        console.log("❌ Organization not found");
        return [];
      }

      const memberIds = orgDoc.data().memberIds || [];
      console.log("📋 Member IDs:", memberIds);

      const members: UserProfile[] = [];

      for (const memberId of memberIds) {
        const userRef = doc(usersCollection, memberId);
        const userDoc = await getDoc(userRef);
        if (userDoc.exists()) {
          members.push({
            uid: userDoc.id,
            ...userDoc.data(),
          } as UserProfile);
        }
      }

      console.log("✅ Found members:", members.length);
      return members;
    } catch (error) {
      console.error("Error getting organization members:", error);
      throw error;
    }
  },

  // Get organization by ID
  async getOrganization(organizationId: string): Promise<Organization | null> {
    try {
      console.log("🔍 Getting organization:", organizationId);

      const orgRef = doc(organizationsCollection, organizationId);
      const orgDoc = await getDoc(orgRef);

      if (!orgDoc.exists()) {
        console.log("❌ Organization not found");
        return null;
      }

      const organization = {
        id: orgDoc.id,
        ...orgDoc.data(),
      } as Organization;

      console.log("✅ Organization found:", organization.name);
      return organization;
    } catch (error) {
      console.error("Error getting organization:", error);
      throw error;
    }
  },

  // Update organization
  async updateOrganization(
    organizationId: string,
    updates: Partial<Organization>,
  ): Promise<void> {
    try {
      console.log("📝 Updating organization:", organizationId, updates);

      const orgRef = doc(organizationsCollection, organizationId);
      await updateDoc(orgRef, {
        ...updates,
        updatedAt: new Date().toISOString(),
      });

      console.log("✅ Organization updated");
    } catch (error) {
      console.error("Error updating organization:", error);
      throw error;
    }
  },

  // Delete organization
  async deleteOrganization(organizationId: string): Promise<void> {
    try {
      console.log("🗑️ Deleting organization:", organizationId);

      const orgRef = doc(organizationsCollection, organizationId);

      // Get all members to remove this org from their profiles
      const orgDoc = await getDoc(orgRef);
      if (orgDoc.exists()) {
        const memberIds = orgDoc.data().memberIds || [];

        // Remove organization from each member's profile
        for (const memberId of memberIds) {
          const userRef = doc(usersCollection, memberId);
          const userDoc = await getDoc(userRef);

          if (userDoc.exists()) {
            const userData = userDoc.data();
            const organizationIds = userData.organizationIds || [];
            const updatedOrgIds = organizationIds.filter(
              (id: string) => id !== organizationId,
            );

            await updateDoc(userRef, {
              organizationIds: updatedOrgIds,
              currentOrganizationId:
                updatedOrgIds.length > 0 ? updatedOrgIds[0] : null,
              updatedAt: new Date().toISOString(),
            });
          }
        }
      }

      // Delete the organization
      await deleteDoc(orgRef);

      console.log("✅ Organization deleted");
    } catch (error) {
      console.error("Error deleting organization:", error);
      throw error;
    }
  },

  // Check if user is a member of organization
  async isUserMember(organizationId: string, userId: string): Promise<boolean> {
    try {
      console.log("🔍 Checking if user is member:", { organizationId, userId });

      const orgRef = doc(organizationsCollection, organizationId);
      const orgDoc = await getDoc(orgRef);

      if (!orgDoc.exists()) {
        return false;
      }

      const memberIds = orgDoc.data().memberIds || [];
      const isMember = memberIds.includes(userId);

      console.log("✅ User is member:", isMember);
      return isMember;
    } catch (error) {
      console.error("Error checking membership:", error);
      throw error;
    }
  },
};
