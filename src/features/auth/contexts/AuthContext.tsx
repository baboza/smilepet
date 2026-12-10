"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { User, onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase/config";
import { doc, getDoc } from "firebase/firestore";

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
          
          let role = !firebaseUser.email && firebaseUser.phoneNumber ? "customer" : "staff";
          let clinicId = "demo-clinic";

          if (userDoc.exists()) {
            const data = userDoc.data();
            role = data.role || "staff";
            clinicId = data.clinicId || "demo-clinic";
          }

          // Force admin role for specific user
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
