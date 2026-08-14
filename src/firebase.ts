import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  onAuthStateChanged,
  User as FirebaseUser,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail
} from 'firebase/auth';
import { 
  getFirestore, 
  initializeFirestore,
  collection, 
  getDocs, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query, 
  where, 
  orderBy,
  setDoc,
  getDoc,
  runTransaction,
  limit
} from 'firebase/firestore';
import { Product, Order, UserProfile, OrderItem, OrderStatus } from './types';
import appletConfig from '../firebase-applet-config.json';

// Read configuration from imported JSON config or environment variables
const firebaseConfig = {
  apiKey: appletConfig?.apiKey || (import.meta as any).env.VITE_FIREBASE_API_KEY,
  authDomain: appletConfig?.authDomain || (import.meta as any).env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: appletConfig?.projectId || (import.meta as any).env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: appletConfig?.storageBucket || (import.meta as any).env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: appletConfig?.messagingSenderId || (import.meta as any).env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: appletConfig?.appId || (import.meta as any).env.VITE_FIREBASE_APP_ID,
  firestoreDatabaseId: appletConfig?.firestoreDatabaseId
};

// Check if valid config exists (at least API key and Project ID)
const isFirebaseConfigured = !!(firebaseConfig.apiKey && firebaseConfig.projectId);

let app;
let authInstance: any = null;
let firestoreInstance: any = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    authInstance = getAuth(app);
    firestoreInstance = firebaseConfig.firestoreDatabaseId 
      ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
      : getFirestore(app);
    console.log("Firebase initialized successfully with project: " + firebaseConfig.projectId);
  } catch (error) {
    console.error("Failed to initialize Firebase:", error);
  }
} else {
  console.log("Firebase credentials not configured. Running in local fallback mode.");
}

export const db = firestoreInstance;

// Helper utility to wrap promises with a timeout to prevent app hanging on flaky/offline connections
const withTimeout = async <T>(
  promise: Promise<T>,
  timeoutMs: number = 8000,
  fallback: T | (() => T | Promise<T>) = undefined as any
): Promise<T> => {
  let timeoutId: any;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error("Timeout"));
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([promise, timeoutPromise]);
    clearTimeout(timeoutId);
    return result;
  } catch (error: any) {
    clearTimeout(timeoutId);
    const isUnavailable = error?.code === 'unavailable' || error?.message?.includes('unavailable') || error?.message?.includes('Timeout');
    if (isUnavailable) {
      console.info("Firestore currently offline or syncing in background; serving cached local data.");
    } else {
      console.warn(`Firestore operation failed (after ${timeoutMs}ms), using local storage fallback.`, error);
    }
    if (typeof fallback === 'function') {
      return (fallback as any)();
    }
    return fallback;
  }
};

// Mock/Fallback implementation for local-only storage
class LocalAuth {
  private listeners: ((user: any) => void)[] = [];
  private currentUser: any = null;
  private usersList: any[] = [];

  constructor() {
    // Load local sessions
    const savedUser = localStorage.getItem('order_mgmt_user');
    if (savedUser) {
      try {
        this.currentUser = JSON.parse(savedUser);
      } catch (e) {
        this.currentUser = null;
      }
    }

    // Load registered users list
    const savedUsers = localStorage.getItem('order_mgmt_users_list');
    if (savedUsers) {
      try {
        this.usersList = JSON.parse(savedUsers);
      } catch (e) {
        this.usersList = [];
      }
    } else {
      // Seed default admin user for instant local testing
      this.usersList = [
        { 
          uid: 'admin_uid_123', 
          username: 'admin', 
          email: 'admin@example.com', 
          displayName: 'ຜູ້ຈັດການລະບົບ', 
          password: '123' 
        }
      ];
      localStorage.setItem('order_mgmt_users_list', JSON.stringify(this.usersList));
    }
  }

  onAuthStateChanged(callback: (user: any) => void) {
    this.listeners.push(callback);
    // Immediately fire with current state
    callback(this.currentUser);
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
    };
  }

  async signUpWithEmailAndPassword(emailOrUsername: string, password: string, displayName: string) {
    const isEmail = emailOrUsername.includes('@');
    const email = isEmail ? emailOrUsername : `${emailOrUsername.toLowerCase()}@demo.com`;
    const username = isEmail ? emailOrUsername.split('@')[0] : emailOrUsername;

    const existing = this.usersList.find(u => 
      u.email.toLowerCase() === email.toLowerCase() || 
      u.username.toLowerCase() === username.toLowerCase()
    );
    
    if (existing) {
      throw new Error('ຊື່ຜູ້ໃຊ້ນີ້ ຫຼື Email ນີ້ມີໃນລະບົບແລ້ວ!');
    }

    const newUser = {
      uid: 'user_' + Math.random().toString(36).substr(2, 9),
      username: username,
      email: email,
      displayName: displayName || username,
      password: password,
      photoURL: `https://api.dicebear.com/7.x/adventurer/svg?seed=${username}`
    };

    this.usersList.push(newUser);
    localStorage.setItem('order_mgmt_users_list', JSON.stringify(this.usersList));
    
    this.currentUser = newUser;
    localStorage.setItem('order_mgmt_user', JSON.stringify(newUser));
    this.listeners.forEach(l => l(newUser));
    return newUser;
  }

  async signInWithEmailAndPassword(emailOrUsername: string, password: string) {
    const isEmail = emailOrUsername.includes('@');
    const email = isEmail ? emailOrUsername : `${emailOrUsername.toLowerCase()}@demo.com`;
    const username = isEmail ? emailOrUsername.split('@')[0] : emailOrUsername;

    let found = this.usersList.find(u => 
      (u.email.toLowerCase() === email.toLowerCase() || u.username.toLowerCase() === username.toLowerCase())
    );

    if (!found) {
      throw new Error('ຊື່ຜູ້ໃຊ້ ຫຼື Email ນີ້ ຍັງບໍ່ໄດ້ລົງທະບຽນໃນລະບົບ (ກະລຸນາລົງທະບຽນກ່ອນເຂົ້າໃຊ້ງານ)');
    }

    if (found.password && found.password !== password) {
      throw new Error('ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ, ກະລຸນາກວດສອບລະຫັດຜ່ານອີກຄັ້ງ');
    }

    this.currentUser = found;
    localStorage.setItem('order_mgmt_user', JSON.stringify(found));
    this.listeners.forEach(l => l(found));
    return found;
  }

  async signInWithGoogle(mockEmail?: string) {
    // Generate a beautiful mock user based on the active user if available
    const email = mockEmail || "user@example.com";
    const displayName = email.split('@')[0];
    const user = {
      uid: "mock_user_123",
      email: email,
      displayName: displayName.charAt(0).toUpperCase() + displayName.slice(1),
      photoURL: `https://api.dicebear.com/7.x/adventurer/svg?seed=${displayName}`
    };
    this.currentUser = user;
    localStorage.setItem('order_mgmt_user', JSON.stringify(user));
    this.listeners.forEach(l => l(user));
    return user;
  }

  async signOut() {
    this.currentUser = null;
    localStorage.removeItem('order_mgmt_user');
    this.listeners.forEach(l => l(null));
  }

  getCurrentUser() {
    return this.currentUser;
  }
}

const localAuth = new LocalAuth();

// Initialize or retrieve products from localStorage
const getLocalProducts = (): Product[] => {
  const data = localStorage.getItem('order_mgmt_products');
  if (!data) {
    // Seed some nice initial products in Lao so the app is instantly rich with content!
    const defaultProducts: Product[] = [
      {
        id: 'prod_1',
        name: 'ເສື້ອຢືດ Cotton 100% ພິເສດ',
        price: 85000,
        costPrice: 50000,
        category: 'ເສື້ອຜ້າ/ເຄື່ອງນຸ່ງ',
        barcode: '8850123456789',
        description: 'ເສື້ອຢືດເນື້ອຜ້າດີ ນຸ່ມສະບາຍ ລະບາຍອາກາດໄດ້ດີ',
        sku: 'TSH-RED-M',
        stock: 50,
        createdAt: new Date().toISOString()
      },
      {
        id: 'prod_2',
        name: 'ໂສ້ງຢີນຂາຍາວ Slim Fit',
        price: 180000,
        costPrice: 120000,
        category: 'ເສື້ອຜ້າ/ເຄື່ອງນຸ່ງ',
        barcode: '8850123456790',
        description: 'ໂສ້ງຢີນຍືດຂາຍາວ ຊົງງາມ ເໝາະກັບທຸກໂອກາດ',
        sku: 'JEAN-BLU-32',
        stock: 30,
        createdAt: new Date().toISOString()
      },
      {
        id: 'prod_3',
        name: 'ເກີບຜ້າໃບ Sneaker Retro',
        price: 320000,
        costPrice: 220000,
        category: 'ເກີບ/ໝວກ/ແຟຊັ່ນ',
        barcode: '8850123456791',
        description: 'ເກີບຜ້າໃບແຟຊັ່ນ ໃສ່ສະບາຍ ພື້ນກັນມື່ນ',
        sku: 'SNE-WHT-42',
        stock: 15,
        createdAt: new Date().toISOString()
      },
      {
        id: 'prod_4',
        name: 'ໝວກແກັບ Minimalist',
        price: 45000,
        costPrice: 25000,
        category: 'ເກີບ/ໝວກ/ແຟຊັ່ນ',
        barcode: '8850123456792',
        description: 'ໝວກແກັບກັນແດດ ແບບລຽບງ່າຍ ສີດຳ',
        sku: 'CAP-BLK-01',
        stock: 100,
        createdAt: new Date().toISOString()
      }
    ];
    localStorage.setItem('order_mgmt_products', JSON.stringify(defaultProducts));
    return defaultProducts;
  }
  return JSON.parse(data);
};

// Initialize or retrieve orders from localStorage
const getLocalOrders = (): Order[] => {
  const data = localStorage.getItem('order_mgmt_orders');
  if (!data) {
    const defaultOrders: Order[] = [
      {
        id: 'ORD-1001',
        customerName: 'ສົມຊາຍ ພົມມະວົງ',
        customerPhone: '020 55667788',
        customerAddress: 'ບ້ານສີຫອມ, ເມືອງຈັນທະບູລີ, ນະຄອນຫຼວງວຽງຈັນ',
        items: [
          { productId: 'prod_1', productName: 'ເສື້ອຢືດ Cotton 100% ພິເສດ', price: 85000, quantity: 2 },
          { productId: 'prod_4', productName: 'ໝວກແກັບ Minimalist', price: 45000, quantity: 1 }
        ],
        totalAmount: 215000,
        status: 'pending',
        trackingNumber: '',
        shippingCompany: 'Anousith Express',
        createdAt: new Date(Date.now() - 3600000 * 5).toISOString(), // 5 hours ago
        updatedAt: new Date(Date.now() - 3600000 * 5).toISOString(),
        userId: 'mock_user_123'
      },
      {
        id: 'ORD-1002',
        customerName: 'ນາງ ແກ້ວມະນີ ວັນນາ',
        customerPhone: '020 99887766',
        customerAddress: 'ບ້ານໂພນສີນວນ, ເມືອງສີສັດຕະນາກ, ນະຄອນຫຼວງວຽງຈັນ',
        items: [
          { productId: 'prod_2', productName: 'ໂສ້ງຢີນຂາຍາວ Slim Fit', price: 180000, quantity: 1 }
        ],
        totalAmount: 180000,
        status: 'shipping',
        trackingNumber: 'ANS123456789LA',
        shippingCompany: 'Anousith Express',
        createdAt: new Date(Date.now() - 3600000 * 24).toISOString(), // 1 day ago
        updatedAt: new Date(Date.now() - 3600000 * 20).toISOString(),
        userId: 'mock_user_123'
      },
      {
        id: 'ORD-1003',
        customerName: 'ພູວົງ ວິໄລສັກ',
        customerPhone: '020 22334455',
        customerAddress: 'ບ້ານຫຼວງພະບາງ, ເມືອງຫຼວງພະບາງ, ແຂວງຫຼວງພະບາງ',
        items: [
          { productId: 'prod_3', productName: 'ເກີບຜ້າໃບ Sneaker Retro', price: 320000, quantity: 1 },
          { productId: 'prod_1', productName: 'ເສື້ອຢືດ Cotton 100% ພິເສດ', price: 85000, quantity: 1 }
        ],
        totalAmount: 405000,
        status: 'completed',
        trackingNumber: 'HAL987654321LA',
        shippingCompany: 'HAL Express',
        createdAt: new Date(Date.now() - 3600000 * 48).toISOString(), // 2 days ago
        updatedAt: new Date(Date.now() - 3600000 * 42).toISOString(),
        userId: 'mock_user_123'
      }
    ];
    localStorage.setItem('order_mgmt_orders', JSON.stringify(defaultOrders));
    return defaultOrders;
  }
  return JSON.parse(data);
};

// API exports mapping back to Firebase or LocalStorage
export const auth = {
  onAuthStateChanged: (callback: (user: any) => void) => {
    if (isFirebaseConfigured && authInstance) {
      return onAuthStateChanged(authInstance, callback);
    } else {
      return localAuth.onAuthStateChanged(callback);
    }
  },
  signInWithGoogle: async (mockEmail?: string) => {
    if (isFirebaseConfigured && authInstance) {
      try {
        const provider = new GoogleAuthProvider();
        const result = await signInWithPopup(authInstance, provider);
        return result.user;
      } catch (error: any) {
        if (error?.code === 'auth/popup-blocked' || error?.message?.includes('popup-blocked')) {
          const customErr = new Error('ປັອບອັບຖືກບລັອກ (Popup Blocked) ໃນໜ້າຈໍພຣີວິວ. ກະລຸນາເຂົ້າສູ່ລະບົບດ້ວຍ Email/Username & ລະຫັດຜ່ານ ຫຼື ເປີດແອັບໃນແທັບໃໝ່.');
          (customErr as any).code = 'auth/popup-blocked';
          throw customErr;
        } else if (error?.code === 'auth/popup-closed-by-user' || error?.message?.includes('popup-closed-by-user')) {
          const customErr = new Error('ທ່ານໄດ້ອັດໜ້າຕ່າງລົງທະບຽນ/ເຂົ້າສູ່ລະບົບ Google ກ່ອນສຳເລັດ. ກະລຸນາລອງໃໝ່ ຫຼື ເຂົ້າສູ່ລະບົບດ້ວຍ Username/Email & ລະຫັດຜ່ານ.');
          (customErr as any).code = 'auth/popup-closed-by-user';
          throw customErr;
        }
        throw error;
      }
    } else {
      return await localAuth.signInWithGoogle(mockEmail);
    }
  },
  signUpWithEmailAndPassword: async (emailOrUsername: string, password: string, displayName: string) => {
    if (isFirebaseConfigured && authInstance) {
      const isEmail = emailOrUsername.includes('@');
      const email = isEmail ? emailOrUsername : `${emailOrUsername.toLowerCase()}@demo.com`;
      const result = await createUserWithEmailAndPassword(authInstance, email, password);
      await updateProfile(result.user, { displayName });
      return result.user;
    } else {
      return await localAuth.signUpWithEmailAndPassword(emailOrUsername, password, displayName);
    }
  },
  signInWithEmailAndPassword: async (emailOrUsername: string, password: string) => {
    if (isFirebaseConfigured && authInstance) {
      const isEmail = emailOrUsername.includes('@');
      const email = isEmail ? emailOrUsername : `${emailOrUsername.toLowerCase()}@demo.com`;
      try {
        const result = await signInWithEmailAndPassword(authInstance, email, password);
        return result.user;
      } catch (error: any) {
        const code = error?.code || '';
        const message = error?.message || '';
        if (
          code === 'auth/user-not-found' || 
          code === 'auth/invalid-credential' || 
          message.includes('user-not-found') || 
          message.includes('invalid-credential')
        ) {
          throw new Error('ຊື່ຜູ້ໃຊ້ ຫຼື Email ນີ້ ຍັງບໍ່ໄດ້ລົງທະບຽນໃນລະບົບ (ກະລຸນາລົງທະບຽນກ່ອນເຂົ້າໃຊ້ງານ)');
        } else if (code === 'auth/wrong-password' || message.includes('wrong-password')) {
          throw new Error('ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ, ກະລຸນາກວດສອບລະຫັດຜ່ານອີກຄັ້ງ');
        } else {
          throw error;
        }
      }
    } else {
      return await localAuth.signInWithEmailAndPassword(emailOrUsername, password);
    }
  },
  signOut: async () => {
    if (isFirebaseConfigured && authInstance) {
      await signOut(authInstance);
    } else {
      await localAuth.signOut();
    }
  },
  sendPasswordResetEmail: async (email: string) => {
    if (isFirebaseConfigured && authInstance) {
      await sendPasswordResetEmail(authInstance, email);
    } else {
      console.log(`Mock password reset email sent to: ${email}`);
    }
  }
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const isPermissionError = error instanceof Error && 
    (error.message.includes('permission') || error.message.includes('Permission') || error.message.includes('insufficient'));
  
  if (isPermissionError) {
    const errInfo: FirestoreErrorInfo = {
      error: error instanceof Error ? error.message : String(error),
      authInfo: {
        userId: authInstance?.currentUser?.uid || null,
        email: authInstance?.currentUser?.email || null,
        emailVerified: authInstance?.currentUser?.emailVerified || null,
        isAnonymous: authInstance?.currentUser?.isAnonymous || null,
        tenantId: authInstance?.currentUser?.tenantId || null,
        providerInfo: authInstance?.currentUser?.providerData?.map((provider: any) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || []
      },
      operationType,
      path
    };
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    throw new Error(JSON.stringify(errInfo));
  }
  
  throw error;
}

// Helper to retrieve all related user IDs (Shop Owner + all their staff members) for shared data queries
export const getAssociatedUserIds = async (userId: string): Promise<string[]> => {
  const associated = [userId];
  try {
    const profiles = await getAllUserProfiles();
    
    // Check if userId is a Shop Owner -> find all staff created by this Shop Owner
    profiles.forEach(p => {
      if (p.createdBy === userId && p.uid && !associated.includes(p.uid)) {
        associated.push(p.uid);
      }
    });

    // Check if userId is a Staff Member -> find parent Shop Owner and sibling staff
    const myProfile = profiles.find(p => p.uid === userId);
    if (myProfile?.createdBy) {
      if (!associated.includes(myProfile.createdBy)) {
        associated.push(myProfile.createdBy);
      }
      profiles.forEach(p => {
        if (p.createdBy === myProfile.createdBy && p.uid && !associated.includes(p.uid)) {
          associated.push(p.uid);
        }
      });
    }
  } catch (err) {
    console.warn("Could not load associated user IDs:", err);
  }
  return associated;
};

// Firestore helper methods wrapped nicely
export const getProducts = async (userId?: string): Promise<Product[]> => {
  const associatedUids = userId ? await getAssociatedUserIds(userId) : [];

  if (isFirebaseConfigured && firestoreInstance) {
    try {
      return await withTimeout(
        (async () => {
          let q;
          if (userId && associatedUids.length > 0) {
            if (associatedUids.length === 1) {
              q = query(
                collection(firestoreInstance, 'products'),
                where('userId', '==', associatedUids[0])
              );
            } else {
              q = query(
                collection(firestoreInstance, 'products'),
                where('userId', 'in', associatedUids.slice(0, 30))
              );
            }
          } else {
            q = query(collection(firestoreInstance, 'products'), orderBy('createdAt', 'desc'));
          }
          const querySnapshot = await getDocs(q);
          const list: Product[] = [];
          querySnapshot.forEach((doc) => {
            list.push({ id: doc.id, ...(doc.data() as any) } as Product);
          });
          
          const sortedList = list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
          
          // Merge with local storage cache to preserve offline products
          const localProducts = getLocalProducts();
          const fetchedIds = new Set(sortedList.map(p => p.id));
          const localOnly = localProducts.filter(p => !fetchedIds.has(p.id) && (userId ? (associatedUids.includes(p.userId) || !p.userId) : true));
          const mergedList = [...sortedList, ...localOnly].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

          localStorage.setItem('order_mgmt_products', JSON.stringify(mergedList));
          return mergedList;
        })(),
        8000,
        () => userId ? getLocalProducts().filter(p => associatedUids.includes(p.userId) || !p.userId) : getLocalProducts()
      );
    } catch (e) {
      console.error("Firestore getProducts failed, using local fallback", e);
      return userId ? getLocalProducts().filter(p => associatedUids.includes(p.userId) || !p.userId) : getLocalProducts();
    }
  } else {
    return userId ? getLocalProducts().filter(p => associatedUids.includes(p.userId) || !p.userId) : getLocalProducts();
  }
};

export const addProduct = async (product: Omit<Product, 'id' | 'createdAt' | 'userId'>, userId: string): Promise<Product> => {
  const newProduct: Omit<Product, 'id'> = {
    ...product,
    userId: userId,
    createdAt: new Date().toISOString()
  };

  // Pre-save to localStorage so local fallback has it instantly (zero latency)
  const products = getLocalProducts();
  const id = 'prod_' + Math.random().toString(36).substr(2, 9);
  const created: Product = { id, ...newProduct };
  products.unshift(created);
  localStorage.setItem('order_mgmt_products', JSON.stringify(products));

  if (isFirebaseConfigured && firestoreInstance) {
    try {
      return await withTimeout(
        (async () => {
          const docRef = await addDoc(collection(firestoreInstance, 'products'), newProduct);
          // Update the locally stored item's ID to match the Firestore doc ID to prevent duplication!
          const updatedProducts = getLocalProducts();
          const localIndex = updatedProducts.findIndex(p => p.id === id);
          if (localIndex !== -1) {
            updatedProducts[localIndex].id = docRef.id;
            localStorage.setItem('order_mgmt_products', JSON.stringify(updatedProducts));
          }
          return { id: docRef.id, ...newProduct } as Product;
        })(),
        8000,
        created
      );
    } catch (e) {
      console.warn("Firestore addProduct failed, fallback used", e);
      return created;
    }
  }

  return created;
};

export const updateProduct = async (id: string, productData: Partial<Product>): Promise<void> => {
  // Always update local cache first!
  const products = getLocalProducts();
  const index = products.findIndex(p => p.id === id);
  if (index !== -1) {
    products[index] = { ...products[index], ...productData };
    localStorage.setItem('order_mgmt_products', JSON.stringify(products));
  }

  if (isFirebaseConfigured && firestoreInstance) {
    try {
      await withTimeout(
        (async () => {
          const docRef = doc(firestoreInstance, 'products', id);
          await updateDoc(docRef, productData);
        })(),
        8000,
        undefined
      );
    } catch (e) {
      console.warn("Firestore updateProduct failed, updated locally", e);
    }
  }
};

export const deleteProduct = async (id: string): Promise<void> => {
  // Always delete local cache first!
  const products = getLocalProducts();
  const filtered = products.filter(p => p.id !== id);
  localStorage.setItem('order_mgmt_products', JSON.stringify(filtered));

  if (isFirebaseConfigured && firestoreInstance) {
    try {
      await withTimeout(
        (async () => {
          const docRef = doc(firestoreInstance, 'products', id);
          await deleteDoc(docRef);
        })(),
        8000,
        undefined
      );
    } catch (e) {
      console.warn("Firestore deleteProduct failed, deleted locally", e);
    }
  }
};

export const getOrders = async (userId?: string): Promise<Order[]> => {
  const associatedUids = userId ? await getAssociatedUserIds(userId) : [];

  if (isFirebaseConfigured && firestoreInstance) {
    try {
      return await withTimeout(
        (async () => {
          let q;
          if (userId && associatedUids.length > 0) {
            if (associatedUids.length === 1) {
              q = query(
                collection(firestoreInstance, 'orders'),
                where('userId', '==', associatedUids[0])
              );
            } else {
              q = query(
                collection(firestoreInstance, 'orders'),
                where('userId', 'in', associatedUids.slice(0, 30))
              );
            }
          } else {
            q = query(collection(firestoreInstance, 'orders'), orderBy('createdAt', 'desc'));
          }
          const querySnapshot = await getDocs(q);
          const list: Order[] = [];
          querySnapshot.forEach((doc) => {
            list.push({ id: doc.id, ...(doc.data() as any) } as Order);
          });
          const sortedList = list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

          // Merge with local storage cache to preserve offline orders and recent local edits
          const localOrders = getLocalOrders();
          const localMap = new Map(localOrders.map(o => [o.id, o]));

          const reconciledList = sortedList.map(fOrder => {
            const lOrder = localMap.get(fOrder.id);
            if (lOrder && lOrder.updatedAt) {
              const localTime = new Date(lOrder.updatedAt).getTime();
              const firestoreTime = fOrder.updatedAt ? new Date(fOrder.updatedAt).getTime() : 0;
              if (localTime > firestoreTime) {
                return { ...fOrder, ...lOrder };
              }
            }
            return fOrder;
          });

          const fetchedIds = new Set(reconciledList.map(o => o.id));
          const localOnly = localOrders.filter(o => !fetchedIds.has(o.id) && (userId ? (associatedUids.includes(o.userId) || o.userId === 'mock_user_123') : true));
          const mergedList = [...reconciledList, ...localOnly].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

          // Sync with localStorage
          localStorage.setItem('order_mgmt_orders', JSON.stringify(mergedList));
          return mergedList;
        })(),
        8000,
        () => userId ? getLocalOrders().filter(o => associatedUids.includes(o.userId) || o.userId === 'mock_user_123') : getLocalOrders()
      );
    } catch (e) {
      console.error("Firestore getOrders failed, using local fallback", e);
      return userId ? getLocalOrders().filter(o => associatedUids.includes(o.userId) || o.userId === 'mock_user_123') : getLocalOrders();
    }
  } else {
    return userId ? getLocalOrders().filter(o => associatedUids.includes(o.userId) || o.userId === 'mock_user_123') : getLocalOrders();
  }
};

export const addOrder = async (orderData: Omit<Order, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'userId'>, userId: string): Promise<Order> => {
  const timestamp = new Date().toISOString();
  let orderIdStr = '';

  const initialStatus: OrderStatus = orderData.trackingNumber && orderData.trackingNumber.trim() !== '' ? 'shipping' : 'pending';

  const newOrder: Omit<Order, 'id'> = {
    ...orderData,
    status: initialStatus,
    createdAt: timestamp,
    updatedAt: timestamp,
    userId: userId
  };

  // Generate a local order ID as fallback
  const localOrders = getLocalOrders();
  const nextNumLocal = localOrders.length > 0 
    ? Math.max(...localOrders.map(o => {
        const match = o.id.match(/\d+/);
        return match ? parseInt(match[0]) : 1000;
      })) + 1 
    : 1001;
  const localOrderIdStr = `ORD-${nextNumLocal}`;
  const createdLocal: Order = { id: localOrderIdStr, ...newOrder };

  const performLocalAdd = () => {
    const orders = getLocalOrders();
    orders.unshift(createdLocal);
    localStorage.setItem('order_mgmt_orders', JSON.stringify(orders));

    const products = getLocalProducts();
    orderData.items.forEach(item => {
      const prodIndex = products.findIndex(p => p.id === item.productId);
      if (prodIndex !== -1) {
        products[prodIndex].stock = Math.max(0, products[prodIndex].stock - item.quantity);
      }
    });
    localStorage.setItem('order_mgmt_products', JSON.stringify(products));
    return createdLocal;
  };

  if (isFirebaseConfigured && firestoreInstance) {
    try {
      return await withTimeout(
        (async () => {
          let nextNum = 1001;
          const latestOrderQuery = query(
            collection(firestoreInstance, 'orders'),
            where('userId', '==', userId)
          );
          const latestOrderSnap = await getDocs(latestOrderQuery);
          if (!latestOrderSnap.empty) {
            const userOrders = latestOrderSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order));
            userOrders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            const latestOrder = userOrders[0];
            const latestId = latestOrder.id;
            const match = latestId.match(/ORD-(\d+)/);
            if (match) {
              nextNum = parseInt(match[1]) + 1;
            } else {
              const genericMatch = latestId.match(/\d+/);
              if (genericMatch) {
                nextNum = parseInt(genericMatch[0]) + 1;
              }
            }
          } else {
            const matchingLocalOrders = getLocalOrders().filter(o => o.userId === userId || o.userId === 'mock_user_123');
            if (matchingLocalOrders.length > 0) {
              nextNum = Math.max(...matchingLocalOrders.map(o => {
                const match = o.id.match(/\d+/);
                return match ? parseInt(match[0]) : 1000;
              })) + 1;
            }
          }

          const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
          orderIdStr = `ORD-${nextNum}-${randomSuffix}`;

          await runTransaction(firestoreInstance, async (transaction) => {
            const productUpdates: { docRef: any; newStock: number }[] = [];
            
            for (const item of orderData.items) {
              if (!item.productId || item.productId.startsWith('custom_')) {
                continue;
              }

              const productRef = doc(firestoreInstance, 'products', item.productId);
              const productDoc = await transaction.get(productRef);
              
              if (productDoc.exists()) {
                const currentStock = productDoc.data().stock || 0;
                if (currentStock < item.quantity) {
                  throw new Error(`ສິນຄ້າ "${item.productName}" ມີຈຳນວນບໍ່ພໍໃນຄັງ (ເຫຼືອພຽງ ${currentStock} ຊິ້ນ)`);
                }
                
                productUpdates.push({
                  docRef: productRef,
                  newStock: currentStock - item.quantity
                });
              }
            }
            
            const orderRef = doc(firestoreInstance, 'orders', orderIdStr);
            transaction.set(orderRef, newOrder);
            
            for (const update of productUpdates) {
              transaction.update(update.docRef, { stock: update.newStock });
            }
          });

          // Sync locally as well!
          const firestoreCreated: Order = { id: orderIdStr, ...newOrder };
          const orders = getLocalOrders();
          orders.unshift(firestoreCreated);
          localStorage.setItem('order_mgmt_orders', JSON.stringify(orders));

          // Deduct local stock as well
          const products = getLocalProducts();
          orderData.items.forEach(item => {
            const prodIndex = products.findIndex(p => p.id === item.productId);
            if (prodIndex !== -1) {
              products[prodIndex].stock = Math.max(0, products[prodIndex].stock - item.quantity);
            }
          });
          localStorage.setItem('order_mgmt_products', JSON.stringify(products));

          return firestoreCreated;
        })(),
        8000,
        performLocalAdd
      );
    } catch (e) {
      console.warn("Firestore addOrder failed, running locally", e);
      return performLocalAdd();
    }
  }

  return performLocalAdd();
};

export const updateStockForItems = async (items: OrderItem[], mode: 'add' | 'subtract'): Promise<void> => {
  if (!items || items.length === 0) return;

  // 1. Update local storage stock
  const products = getLocalProducts();
  let modified = false;
  items.forEach(item => {
    if (!item.productId) return;
    const prodIndex = products.findIndex(p => p.id === item.productId);
    if (prodIndex !== -1) {
      if (mode === 'add') {
        products[prodIndex].stock = (products[prodIndex].stock || 0) + item.quantity;
      } else {
        products[prodIndex].stock = Math.max(0, (products[prodIndex].stock || 0) - item.quantity);
      }
      modified = true;
    }
  });
  if (modified) {
    localStorage.setItem('order_mgmt_products', JSON.stringify(products));
  }

  // 2. Update Firestore stock if configured
  if (isFirebaseConfigured && firestoreInstance) {
    try {
      await withTimeout(
        runTransaction(firestoreInstance, async (transaction) => {
          for (const item of items) {
            if (!item.productId || item.productId.startsWith('custom_')) continue;
            const productRef = doc(firestoreInstance, 'products', item.productId);
            const productDoc = await transaction.get(productRef);
            if (productDoc.exists()) {
              const currentStock = productDoc.data().stock || 0;
              const newStock = mode === 'add'
                ? currentStock + item.quantity
                : Math.max(0, currentStock - item.quantity);
              transaction.update(productRef, { stock: newStock });
            }
          }
        }),
        8000,
        undefined
      );
    } catch (e) {
      console.warn("Firestore stock update failed, stock updated locally", e);
    }
  }
};

export const updateOrder = async (id: string, orderData: Partial<Order>, existingOrder?: Order): Promise<void> => {
  const updatedData = {
    ...orderData,
    updatedAt: new Date().toISOString()
  };

  const orders = getLocalOrders();
  const index = orders.findIndex(o => o.id === id);
  const currentOrder = existingOrder || (index !== -1 ? orders[index] : undefined);

  // Auto-manage stock if status changes to or from 'cancelled'
  if (currentOrder && orderData.status && orderData.status !== currentOrder.status) {
    if (currentOrder.status !== 'cancelled' && orderData.status === 'cancelled') {
      // Return stock automatically when cancelled
      await updateStockForItems(currentOrder.items, 'add');
    } else if (currentOrder.status === 'cancelled' && orderData.status !== 'cancelled') {
      // Re-deduct stock if un-cancelled
      await updateStockForItems(currentOrder.items, 'subtract');
    }
  }

  // Always update local storage first
  if (index !== -1) {
    orders[index] = { ...orders[index], ...updatedData };
  } else if (currentOrder) {
    orders.unshift({ ...currentOrder, ...updatedData });
  }
  localStorage.setItem('order_mgmt_orders', JSON.stringify(orders));

  if (isFirebaseConfigured && firestoreInstance) {
    try {
      await withTimeout(
        (async () => {
          const docRef = doc(firestoreInstance, 'orders', id);
          await setDoc(docRef, updatedData, { merge: true });
        })(),
        8000,
        undefined
      );
    } catch (e) {
      console.warn("Firestore updateOrder failed, updated locally", e);
    }
  }
};

export const deleteOrder = async (id: string, existingOrder?: Order): Promise<void> => {
  const orders = getLocalOrders();
  const index = orders.findIndex(o => o.id === id);
  const currentOrder = existingOrder || (index !== -1 ? orders[index] : undefined);

  // Auto-restore stock if deleted order was NOT already cancelled
  if (currentOrder && currentOrder.status !== 'cancelled' && currentOrder.items) {
    await updateStockForItems(currentOrder.items, 'add');
  }

  // Always delete local storage
  const filtered = orders.filter(o => o.id !== id);
  localStorage.setItem('order_mgmt_orders', JSON.stringify(filtered));

  if (isFirebaseConfigured && firestoreInstance) {
    try {
      await withTimeout(
        (async () => {
          const docRef = doc(firestoreInstance, 'orders', id);
          await deleteDoc(docRef);
        })(),
        8000,
        undefined
      );
    } catch (e) {
      console.warn("Firestore deleteOrder failed, deleted locally", e);
    }
  }
};

export const getUserProfile = async (uid: string, userEmail?: string): Promise<UserProfile | null> => {
  const getLocalProfile = () => {
    const profiles = JSON.parse(localStorage.getItem('order_mgmt_user_profiles') || '[]');
    let profile = profiles.find((p: any) => p.uid === uid);
    if (profile) return profile;

    if (userEmail) {
      const cleanEmail = userEmail.trim().toLowerCase();
      const cleanUsername = cleanEmail.includes('@') ? cleanEmail.split('@')[0] : cleanEmail;

      profile = profiles.find((p: any) => {
        if (!p.email && !p.displayName) return false;
        const pEmail = (p.email || '').trim().toLowerCase();
        const pUsername = pEmail.includes('@') ? pEmail.split('@')[0] : pEmail;
        const pName = (p.displayName || '').trim().toLowerCase();
        return (
          pEmail === cleanEmail ||
          pEmail === `${cleanUsername}@demo.com` ||
          pUsername === cleanUsername ||
          pName === cleanUsername
        );
      });

      if (profile) {
        profile.uid = uid;
        localStorage.setItem('order_mgmt_user_profiles', JSON.stringify(profiles));
        return profile;
      }
    }
    return null;
  };

  if (isFirebaseConfigured && firestoreInstance) {
    try {
      return await withTimeout(
        (async () => {
          const docRef = doc(firestoreInstance, 'users', uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const pData = docSnap.data() as UserProfile;
            // Cache locally
            const profiles = JSON.parse(localStorage.getItem('order_mgmt_user_profiles') || '[]');
            const index = profiles.findIndex((p: any) => p.uid === uid);
            if (index !== -1) {
              profiles[index] = pData;
            } else {
              profiles.push(pData);
            }
            localStorage.setItem('order_mgmt_user_profiles', JSON.stringify(profiles));
            return pData;
          }

          // Search across all profiles if userEmail provided
          if (userEmail) {
            const cleanEmail = userEmail.trim().toLowerCase();
            const cleanUsername = cleanEmail.includes('@') ? cleanEmail.split('@')[0] : cleanEmail;

            const allProfiles = await getAllUserProfiles();
            const match = allProfiles.find((p: any) => {
              if (!p.email && !p.displayName) return false;
              const pEmail = (p.email || '').trim().toLowerCase();
              const pUsername = pEmail.includes('@') ? pEmail.split('@')[0] : pEmail;
              const pName = (p.displayName || '').trim().toLowerCase();
              return (
                pEmail === cleanEmail ||
                pEmail === `${cleanUsername}@demo.com` ||
                pUsername === cleanUsername ||
                pName === cleanUsername
              );
            });

            if (match) {
              const updatedMatch = { ...match, uid };
              await setDoc(docRef, updatedMatch);
              
              const profiles = JSON.parse(localStorage.getItem('order_mgmt_user_profiles') || '[]');
              const index = profiles.findIndex((p: any) => p.uid === match.uid || p.email === match.email);
              if (index !== -1) {
                profiles[index] = updatedMatch;
              } else {
                profiles.push(updatedMatch);
              }
              localStorage.setItem('order_mgmt_user_profiles', JSON.stringify(profiles));
              return updatedMatch;
            }
          }

          return getLocalProfile();
        })(),
        8000,
        getLocalProfile
      );
    } catch (e) {
      console.warn("Firestore getUserProfile failed, using local", e);
      return getLocalProfile();
    }
  }

  return getLocalProfile();
};

export const createUserProfile = async (profile: UserProfile): Promise<void> => {
  const saveLocalProfile = () => {
    const profiles = JSON.parse(localStorage.getItem('order_mgmt_user_profiles') || '[]');
    const index = profiles.findIndex((p: any) => p.uid === profile.uid);
    if (index !== -1) {
      profiles[index] = profile;
    } else {
      profiles.push(profile);
    }
    localStorage.setItem('order_mgmt_user_profiles', JSON.stringify(profiles));
  };

  saveLocalProfile();

  if (isFirebaseConfigured && firestoreInstance) {
    try {
      await withTimeout(
        (async () => {
          const docRef = doc(firestoreInstance, 'users', profile.uid);
          await setDoc(docRef, profile);
        })(),
        8000,
        undefined
      );
    } catch (e) {
      console.warn("Firestore createUserProfile failed, saved locally", e);
    }
  }
};

export const updateUserProfile = async (uid: string, profileData: Partial<UserProfile>): Promise<void> => {
  const updateLocalProfile = () => {
    const profiles = JSON.parse(localStorage.getItem('order_mgmt_user_profiles') || '[]');
    const index = profiles.findIndex((p: any) => p.uid === uid);
    if (index !== -1) {
      profiles[index] = { ...profiles[index], ...profileData };
      localStorage.setItem('order_mgmt_user_profiles', JSON.stringify(profiles));
    }
  };

  updateLocalProfile();

  if (isFirebaseConfigured && firestoreInstance) {
    try {
      await withTimeout(
        (async () => {
          const docRef = doc(firestoreInstance, 'users', uid);
          await updateDoc(docRef, profileData);
        })(),
        8000,
        undefined
      );
    } catch (e) {
      console.warn("Firestore updateUserProfile failed, updated locally", e);
    }
  }
};

export const getAllUserProfiles = async (): Promise<UserProfile[]> => {
  const getLocalProfiles = () => {
    const profiles = JSON.parse(localStorage.getItem('order_mgmt_user_profiles') || '[]');
    const adminExists = profiles.some((p: any) => p.email === 'admin@example.com' || p.role === 'admin' || p.uid === 'admin_uid_123');
    if (!adminExists) {
      const defaultAdminProfile: UserProfile = {
        uid: 'admin_uid_123',
        email: 'admin@example.com',
        displayName: 'ຜູ້ຈັດການລະບົບ',
        role: 'admin',
        expiresAt: null,
        status: 'active',
        createdAt: new Date().toISOString()
      };
      profiles.push(defaultAdminProfile);
      localStorage.setItem('order_mgmt_user_profiles', JSON.stringify(profiles));
    }
    return profiles;
  };

  if (isFirebaseConfigured && firestoreInstance) {
    try {
      return await withTimeout(
        (async () => {
          const querySnapshot = await getDocs(collection(firestoreInstance, 'users'));
          const list: UserProfile[] = [];
          querySnapshot.forEach((doc) => {
            list.push(doc.data() as UserProfile);
          });
          const sorted = list.sort((a, b) => {
            if (a.role === 'admin' && b.role !== 'admin') return -1;
            if (a.role !== 'admin' && b.role === 'admin') return 1;
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
          });
          // Cache locally
          localStorage.setItem('order_mgmt_user_profiles', JSON.stringify(sorted));
          return sorted;
        })(),
        8000,
        getLocalProfiles
      );
    } catch (e) {
      console.warn("Firestore getAllUserProfiles failed, using local", e);
      return getLocalProfiles();
    }
  }

  return getLocalProfiles();
};

export const deleteUserProfile = async (uid: string): Promise<void> => {
  const deleteLocalProfile = () => {
    const profiles = JSON.parse(localStorage.getItem('order_mgmt_user_profiles') || '[]');
    const filteredProfiles = profiles.filter((p: any) => p.uid !== uid);
    localStorage.setItem('order_mgmt_user_profiles', JSON.stringify(filteredProfiles));

    const usersList = JSON.parse(localStorage.getItem('order_mgmt_users_list') || '[]');
    const filteredUsers = usersList.filter((u: any) => u.uid !== uid);
    localStorage.setItem('order_mgmt_users_list', JSON.stringify(filteredUsers));
  };

  deleteLocalProfile();

  if (isFirebaseConfigured && firestoreInstance) {
    try {
      await withTimeout(
        (async () => {
          const docRef = doc(firestoreInstance, 'users', uid);
          await deleteDoc(docRef);
        })(),
        8000,
        undefined
      );
    } catch (e) {
      console.warn("Firestore deleteUserProfile failed, deleted locally", e);
    }
  }
};

export const updateCustomerOrdersInfo = async (
  userId: string,
  oldPhone: string,
  newInfo: { name: string; phone: string; address: string }
): Promise<void> => {
  const orders = getLocalOrders();
  const targetOrders = orders.filter(o => o.customerPhone === oldPhone);
  
  if (targetOrders.length === 0) return;

  targetOrders.forEach(o => {
    o.customerName = newInfo.name;
    o.customerPhone = newInfo.phone;
    o.customerAddress = newInfo.address;
    o.updatedAt = new Date().toISOString();
  });
  localStorage.setItem('order_mgmt_orders', JSON.stringify(orders));

  if (isFirebaseConfigured && firestoreInstance) {
    try {
      await withTimeout(
        (async () => {
          for (const order of targetOrders) {
            const docRef = doc(firestoreInstance, 'orders', order.id);
            await updateDoc(docRef, {
              customerName: newInfo.name,
              customerPhone: newInfo.phone,
              customerAddress: newInfo.address,
              updatedAt: new Date().toISOString()
            });
          }
        })(),
        3000,
        undefined
      );
    } catch (e) {
      console.warn("Firestore updateCustomerOrdersInfo failed, updated locally", e);
    }
  }
};

export const createNewUserAccount = async (newUserData: {
  displayName: string;
  email: string;
  password?: string;
  role: 'admin' | 'user';
  expiresAt: string | null;
  permissions?: string[];
  createdBy?: string;
}): Promise<UserProfile> => {
  const uid = 'user_' + Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
  
  const defaultPermissions = newUserData.role === 'admin' 
    ? ['overview', 'customers', 'products', 'new-order', 'orders-list', 'print-label', 'settings', 'user-management']
    : (newUserData.permissions || ['overview', 'customers', 'products', 'new-order', 'orders-list', 'print-label', 'settings']);

  const newProfile: UserProfile = {
    uid,
    email: newUserData.email.trim(),
    displayName: newUserData.displayName.trim(),
    photoURL: `https://api.dicebear.com/7.x/adventurer/svg?seed=${uid}`,
    role: newUserData.role,
    expiresAt: newUserData.expiresAt,
    status: 'active',
    createdAt: new Date().toISOString(),
    permissions: defaultPermissions,
    createdBy: newUserData.createdBy
  };

  // Add to local auth users list if password provided
  const usersList = JSON.parse(localStorage.getItem('order_mgmt_users_list') || '[]');
  const username = newUserData.email.includes('@') ? newUserData.email.split('@')[0] : newUserData.email;
  usersList.push({
    uid,
    username,
    email: newUserData.email.trim(),
    displayName: newUserData.displayName.trim(),
    password: newUserData.password || '123456',
    photoURL: newProfile.photoURL
  });
  localStorage.setItem('order_mgmt_users_list', JSON.stringify(usersList));

  // Save user profile
  await createUserProfile(newProfile);

  return newProfile;
};

export { isFirebaseConfigured };

