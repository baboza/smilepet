import { storage } from "./config";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";

const compressImageToDataUrl = (file: File, maxSize = 640, quality = 0.75): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("ไม่สามารถอ่านไฟล์รูปภาพได้"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("ไฟล์ไม่ใช่รูปภาพที่รองรับ"));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          if (width > height) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          } else {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
};

/**
 * อัปโหลดรูปภาพไปยัง Firebase Storage
 * หากไม่มีสิทธิ์เขียน Firebase Storage (storage/unauthorized) จะย่อขนาดรูปและแปลงเป็น Data URL แทน
 * @param file ไฟล์รูปภาพที่ต้องการอัปโหลด
 * @param path พาทที่ต้องการเก็บใน Storage เช่น `pets/${petId}/profile.jpg`
 * @returns Promise<string> URL ของรูปภาพสำหรับนำไปบันทึกลง Firestore
 */
export const uploadImage = async (file: File, path: string): Promise<string> => {
  if (!file) throw new Error("No file provided");

  try {
    const storageRef = ref(storage, path);
    const snapshot = await uploadBytes(storageRef, file);
    const downloadURL = await getDownloadURL(snapshot.ref);
    return downloadURL;
  } catch (error: any) {
    if (error?.code === "storage/unauthorized" || error?.code === "storage/unauthenticated") {
      console.warn("Firebase Storage unauthorized; falling back to compressed Data URL.");
      return compressImageToDataUrl(file);
    }
    throw error;
  }
};
