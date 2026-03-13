import {
  boardsCollection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  onSnapshot,
} from "../firebase";
import { organizationService } from "./organizationService";
import type { Board } from "../types";

// Helper to convert Firebase data to Board
const convertToBoard = (doc: any): Board => {
  const data = doc.data();
  return {
    id: doc.id,
    name: data.name || "",
    color: data.color || "blue",
    description: data.description || "",
    ownerId: data.ownerId || "",
    organizationId: data.organizationId || "",
    memberIds: data.memberIds || [],
    visibility: data.visibility || "org", // Default to "org" if not set
    createdAt: data.createdAt || new Date().toISOString(),
    updatedAt: data.updatedAt || new Date().toISOString(),
  };
};

export const boardService = {
  async createBoard(
    boardData: Omit<Board, "id" | "createdAt" | "updatedAt">,
  ): Promise<string> {
    try {
      const now = new Date().toISOString();
      console.log("📝 Creating board with data:", {
        ...boardData,
        createdAt: now,
        updatedAt: now,
      });

      // Ensure organizationId is set and visibility defaults to "org"
      const boardToCreate = {
        ...boardData,
        organizationId: boardData.organizationId || "",
        visibility: boardData.visibility || "org",
        memberIds: boardData.memberIds || [boardData.ownerId],
        createdAt: now,
        updatedAt: now,
      };

      const docRef = await addDoc(boardsCollection, boardToCreate);

      console.log("✅ Board created with ID:", docRef.id);
      return docRef.id;
    } catch (error) {
      console.error("Error creating board:", error);
      throw error;
    }
  },

  async getUserBoards(userId: string): Promise<Board[]> {
    try {
      console.log("🔍 Getting boards for user:", userId);

      const querySnapshot = await getDocs(boardsCollection);
      const allBoards = querySnapshot.docs.map((doc) => convertToBoard(doc));

      // Get user's organizations
      const userOrgs = await organizationService.getUserOrganizations(userId);
      const userOrgIds = userOrgs.map((org) => org.id);

      console.log("🏢 User organizations:", userOrgIds);

      const filteredBoards = allBoards.filter((board) => {
        // Check if user is owner or member
        const isOwner = board.ownerId === userId;
        const isMember = board.memberIds.includes(userId);

        // Check if board belongs to user's organization
        const isInUserOrg = userOrgIds.includes(board.organizationId);

        // Board is visible to all organization members
        if (board.visibility === "org" && isInUserOrg) {
          console.log(`✅ Board "${board.name}" visible via org membership`);
          return true;
        }

        // Board is private - only owner and explicit members
        const shouldInclude = isOwner || isMember;
        if (shouldInclude) {
          console.log(`✅ Board "${board.name}" visible via direct access`);
        }

        return shouldInclude;
      });

      console.log("🎯 Returning boards:", filteredBoards.length);
      return filteredBoards;
    } catch (error) {
      console.error("Error getting user boards:", error);
      throw error;
    }
  },

  async getMemberBoards(userId: string): Promise<Board[]> {
    try {
      console.log("🔍 Getting member boards for user:", userId);

      const querySnapshot = await getDocs(boardsCollection);
      const allBoards = querySnapshot.docs.map((doc) => convertToBoard(doc));

      const memberBoards = allBoards.filter((board) =>
        board.memberIds.includes(userId),
      );

      console.log("🎯 Returning member boards:", memberBoards.length);
      return memberBoards;
    } catch (error) {
      console.error("Error getting member boards:", error);
      throw error;
    }
  },

  async updateBoard(boardId: string, updates: Partial<Board>): Promise<void> {
    try {
      console.log("📝 Updating board:", boardId, updates);

      const boardRef = doc(boardsCollection, boardId);
      await updateDoc(boardRef, {
        ...updates,
        updatedAt: new Date().toISOString(),
      });

      console.log("✅ Board updated successfully");
    } catch (error) {
      console.error("Error updating board:", error);
      throw error;
    }
  },

  async deleteBoard(boardId: string): Promise<void> {
    try {
      console.log("🗑️ Deleting board:", boardId);

      const boardRef = doc(boardsCollection, boardId);
      await deleteDoc(boardRef);

      console.log("✅ Board deleted successfully");
    } catch (error) {
      console.error("Error deleting board:", error);
      throw error;
    }
  },

  subscribeToUserBoards(userId: string, callback: (boards: Board[]) => void) {
    console.log("📡 Setting up real-time board subscription for user:", userId);

    return onSnapshot(
      boardsCollection,
      async (snapshot) => {
        console.log(
          "📢 Firestore emitted NEW board snapshot:",
          snapshot.docs.length,
          "documents",
        );

        // Get user's organizations
        const userOrgs = await organizationService.getUserOrganizations(userId);
        const userOrgIds = userOrgs.map((org) => org.id);
        console.log("🏢 User belongs to organizations:", userOrgIds);

        const allBoards = snapshot.docs.map((doc) => {
          const data = doc.data();
          console.log(
            "📄 Board doc:",
            doc.id,
            "- Name:",
            data.name,
            "- Owner:",
            data.ownerId,
            "- Org:",
            data.organizationId,
            "- Visibility:",
            data.visibility,
          );
          return convertToBoard(doc);
        });

        const userBoards = allBoards.filter((board) => {
          const isOwner = board.ownerId === userId;
          const isMember = board.memberIds.includes(userId);
          const isInUserOrg = userOrgIds.includes(board.organizationId);

          // Board is visible to all organization members
          if (board.visibility === "org" && isInUserOrg) {
            console.log(`✅ Board "${board.name}" visible via org membership`);
            return true;
          }

          // Board is private - only owner and explicit members
          const shouldInclude = isOwner || isMember;
          if (shouldInclude) {
            console.log(`✅ Board "${board.name}" visible via direct access`);
          }

          return shouldInclude;
        });

        console.log(
          "👤 Filtered to user boards:",
          userBoards.length,
          userBoards.map((b) => b.name),
        );

        // Always call callback with the latest boards
        callback(userBoards);
      },
      (error) => {
        console.error("❌ Error in board subscription:", error);
      },
    );
  },

  async getBoardById(boardId: string): Promise<Board | null> {
    try {
      console.log("🔍 Getting board by ID:", boardId);

      const boardRef = doc(boardsCollection, boardId);
      const boardDoc = await getDoc(boardRef);

      if (!boardDoc.exists()) {
        console.log("❌ Board not found");
        return null;
      }

      const board = convertToBoard(boardDoc);
      console.log("✅ Board found:", board.name);
      return board;
    } catch (error) {
      console.error("Error getting board:", error);
      throw error;
    }
  },

  async addMemberToBoard(boardId: string, userId: string): Promise<void> {
    try {
      console.log("👥 Adding member to board:", { boardId, userId });

      const boardRef = doc(boardsCollection, boardId);
      const boardDoc = await getDoc(boardRef);

      if (!boardDoc.exists()) {
        throw new Error("Board not found");
      }

      const boardData = boardDoc.data();
      const currentMembers = boardData.memberIds || [];

      if (!currentMembers.includes(userId)) {
        await updateDoc(boardRef, {
          memberIds: [...currentMembers, userId],
          updatedAt: new Date().toISOString(),
        });
        console.log("✅ Member added to board");
      } else {
        console.log("👤 User is already a member of this board");
      }
    } catch (error) {
      console.error("Error adding member to board:", error);
      throw error;
    }
  },

  async removeMemberFromBoard(boardId: string, userId: string): Promise<void> {
    try {
      console.log("👥 Removing member from board:", { boardId, userId });

      const boardRef = doc(boardsCollection, boardId);
      const boardDoc = await getDoc(boardRef);

      if (!boardDoc.exists()) {
        throw new Error("Board not found");
      }

      const boardData = boardDoc.data();
      const currentMembers = boardData.memberIds || [];

      await updateDoc(boardRef, {
        memberIds: currentMembers.filter((id: string) => id !== userId),
        updatedAt: new Date().toISOString(),
      });

      console.log("✅ Member removed from board");
    } catch (error) {
      console.error("Error removing member from board:", error);
      throw error;
    }
  },
};
