"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { User, onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase/config";
import { doc, getDoc, collection, getDocs, query, where } from "firebase/firestore";

export const STAFF_ROLES = new Set([
  "superadmin",
  "owner",
  "admin",
  "doctor",
  "reception",
  "staff",
]);

interface AuthUser extends User {
  role?: string;
  clinicId?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          // Fetch additional user role from Firestore
          const userDoc = await getDoc(doc(db, "users", firebaseUser.uid));

          // Default every new/unrecognized user to "customer" (general user), NEVER "staff"
          let role = "customer";
          let clinicId = "demo-clinic";

          if (userDoc.exists()) {
            const data = userDoc.data();
            role = data.role || "customer";
            clinicId = data.clinicId || "demo-clinic";
          } else if (firebaseUser.email) {
            // Check if admin pre-invited this email as clinic staff in `users`
            try {
              const invitedSnap = await getDocs(
                query(collection(db, "users"), where("email", "==", firebaseUser.email))
              );
              const invitedDoc = invitedSnap.docs.find((d) => d.id !== firebaseUser.uid);
              if (invitedDoc) {
                const invitedData = invitedDoc.data();
                if (invitedData.role && STAFF_ROLES.has(invitedData.role)) {
                  role = invitedData.role;
                }
                if (invitedData.clinicId) {
                  clinicId = invitedData.clinicId;
                }
              }
            } catch {
              // Ignore lookup error and keep safe default "customer"
            }
          }

          // Force admin role for clinic owner
          if (firebaseUser.email === "jirawat.s@msu.ac.th") {
            role = "admin";
          }

          // Auto-create or sync Google profile photo & displayName into Firestore
          try {
            const { setDoc } = await import("firebase/firestore");
            if (!userDoc.exists()) {
              await setDoc(doc(db, "users", firebaseUser.uid), {
                email: firebaseUser.email || "",
                phoneNumber: firebaseUser.phoneNumber || "",
                name: firebaseUser.displayName || firebaseUser.phoneNumber || "",
                displayName: firebaseUser.displayName || firebaseUser.phoneNumber || "",
                photoURL: firebaseUser.photoURL || "",
                role,
                clinicId,
                createdAt: new Date().toISOString(),
              });
            } else {
              const existing = userDoc.data();
              if (
                (firebaseUser.photoURL && existing.photoURL !== firebaseUser.photoURL) ||
                (firebaseUser.displayName && !existing.displayName)
              ) {
                await setDoc(
                  doc(db, "users", firebaseUser.uid),
                  {
                    photoURL: firebaseUser.photoURL || existing.photoURL || "",
                    displayName: existing.displayName || firebaseUser.displayName || "",
                    ...(existing.name ? {} : { name: firebaseUser.displayName || "" }),
                  },
                  { merge: true }
                );
              }
            }
          } catch (err) {
            console.error("Failed to sync user profile doc:", err);
          }

          // Sync staff analytics exclusion flag
          try {
            if (STAFF_ROLES.has(role)) {
              window.localStorage.setItem("smilepet_staff_uid", firebaseUser.uid);
            } else {
              window.localStorage.removeItem("smilepet_staff_uid");
            }
          } catch {
            // Ignore storage errors
          }

          setUser({
            ...firebaseUser,
            role,
            clinicId,
          });
        } catch (error) {
          console.error("Error fetching user data:", error);
          setUser(firebaseUser);
        }
      } else {
        try {
          window.localStorage.removeItem("smilepet_staff_uid");
        } catch {
          // Ignore storage errors
        }
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading }}>
      {children}
    </AuthContext.Provider>
  );
};
