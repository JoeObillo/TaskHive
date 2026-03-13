import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  getDoc,
  query,
  where,
  Timestamp,
  doc,
  setDoc,
  orderBy,
  limit,
  updateDoc,
  deleteDoc,
  onSnapshot,
} from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyBPdmII2WDa_iILu6GcyW5Da1TDzNHKRSs",
  authDomain: "taskhive-d88a4.firebaseapp.com",
  projectId: "taskhive-d88a4",
  storageBucket: "taskhive-d88a4.firebasestorage.app",
  messagingSenderId: "384773868182",
  appId: "1:384773868182:web:038b6ac3782e0ddf9010b7",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const storage = getStorage(app);

// Collections
const boardsCollection = collection(db, "boards");
const tasksCollection = collection(db, "tasks");
const activitiesCollection = collection(db, "activities");
export const organizationsCollection = collection(db, "organizations");
export const usersCollection = collection(db, "users");
export const invitationsCollection = collection(db, "invitations");

export {
  app,
  db,
  auth,
  storage,
  boardsCollection,
  tasksCollection,
  activitiesCollection,
  addDoc,
  getDocs,
  query,
  where,
  setDoc,
  Timestamp,
  doc,
  orderBy,
  limit,
  getDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
};
