import { Injectable, inject } from '@angular/core';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  Firestore,
} from '@angular/fire/firestore';
import { FirebaseApp } from '@angular/fire/app';

@Injectable({
  providedIn: 'root',
})
export class FirestoreProviderService {
  private firestoreInstance: Firestore | null = null;
  private readonly firebaseApp = inject(FirebaseApp);

  getFirestore(): Firestore {
    if (!this.firestoreInstance) {
      this.firestoreInstance = initializeFirestore(this.firebaseApp, {
        // Multi-tab: with the app open in several tabs the data still stays on the device
        // (otherwise Firestore falls back to memory and nothing would work offline).
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      });
    }
    return this.firestoreInstance;
  }
}
