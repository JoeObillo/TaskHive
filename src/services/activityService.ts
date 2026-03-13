import { activitiesCollection, addDoc, getDocs, onSnapshot } from "../firebase"; // Removed: query, orderBy, limit
import type { Activity } from "../types";

// Helper to convert Firebase data to Activity
const convertToActivity = (doc: any): Activity => {
  const data = doc.data();
  return {
    id: doc.id,
    type: data.type || "board_created",
    userId: data.userId || "",
    userName: data.userName || "",
    message: data.message || "",
    createdAt: data.createdAt || new Date().toISOString(),
    metadata: data.metadata || {},
  };
};

export const activityService = {
  async createActivity(
    activityData: Omit<Activity, "id" | "createdAt">
  ): Promise<string> {
    try {
      const docRef = await addDoc(activitiesCollection, {
        ...activityData,
        createdAt: new Date().toISOString(),
      });
      return docRef.id;
    } catch (error) {
      console.error("Error creating activity:", error);
      throw error;
    }
  },

  async getRecentActivities(count: number = 10): Promise<Activity[]> {
    try {
      // Get ALL activities and sort client-side
      const querySnapshot = await getDocs(activitiesCollection);
      const allActivities = querySnapshot.docs.map((doc) =>
        convertToActivity(doc)
      );

      // Sort by date (newest first) client-side
      return allActivities
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
        .slice(0, count);
    } catch (error) {
      console.error("Error getting activities:", error);
      throw error;
    }
  },

  subscribeToActivities(
    callback: (activities: Activity[]) => void,
    count: number = 10
  ) {
    // Get ALL activities and sort client-side
    return onSnapshot(activitiesCollection, (snapshot) => {
      const allActivities = snapshot.docs.map((doc) => convertToActivity(doc));

      // Sort by date (newest first) client-side
      const sortedActivities = allActivities
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
        .slice(0, count);

      callback(sortedActivities);
    });
  },
};
