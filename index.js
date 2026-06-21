const express = require('express');
const admin = require('firebase-admin');
const app = express();
const port = process.env.PORT || 3000;

// Enable JSON body parsing
app.use(express.json());

// Initialize Firebase Admin SDK
const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT;
const databaseURL = "https://convo-x-ae6dc-default-rtdb.firebaseio.com";

if (serviceAccountKey) {
  try {
    const serviceAccount = JSON.parse(serviceAccountKey);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      databaseURL: databaseURL
    });
    console.log("Firebase Admin SDK initialized successfully with Realtime Database.");
    console.log("Project ID:", admin.app().options.credential.projectId || serviceAccount.project_id);
    console.log("Database URL:", databaseURL);
  } catch (error) {
    console.error("Error parsing FIREBASE_SERVICE_ACCOUNT environment variable:", error);
  }
} else {
  console.warn("FIREBASE_SERVICE_ACCOUNT environment variable is missing. FCM functionality will be disabled.");
}

app.get('/', (req, res) => {
  res.send('Convo-X Backend Running');
});

// Debug endpoint to check top-level keys of the Realtime Database
app.get('/debugRoot', async (req, res) => {
  try {
    const snapshot = await admin.database().ref('/').once('value');
    const data = snapshot.val();
    const keys = data ? Object.keys(data) : [];
    
    res.status(200).json({
      success: true,
      projectId: admin.app().options.credential.projectId || "Check environment variable",
      databaseURL: databaseURL,
      keys: keys
    });
  } catch (error) {
    console.error("Error in debugRoot:", error);
    res.status(500).json({
      success: false,
      error: error.message,
      projectId: admin.app().options.credential.projectId || "Unknown",
      databaseURL: databaseURL
    });
  }
});

// Debug endpoint to check full user data from Firebase
app.get('/debugUser', async (req, res) => {
  const uid = req.query.uid;
  if (!uid) {
    return res.status(400).json({ success: false, error: 'Missing uid parameter' });
  }

  try {
    const snapshot = await admin.database().ref(`Users/${uid}`).once('value');
    const userData = snapshot.val();

    if (!userData) {
      return res.status(404).json({ success: false, error: `No user found at path Users/${uid}`, path: `Users/${uid}` });
    }

    res.status(200).json({
      success: true,
      uid: uid,
      data: userData
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Temporary GET endpoint for testing notifications
app.get('/testNotification', async (req, res) => {
  const uid = req.query.uid;

  if (!uid) {
    return res.status(400).json({
      success: false,
      error: 'Missing required query parameter: uid'
    });
  }

  try {
    // 1. Fetch token from Realtime Database
    const snapshot = await admin.database().ref(`Users/${uid}/fcmToken`).once('value');
    const fcmToken = snapshot.val();

    if (!fcmToken) {
      return res.status(404).json({
        success: false,
        error: `FCM token not found for UID: ${uid}`
      });
    }

    // 2. Prepare message
    const message = {
      notification: {
        title: "Convo-X Test",
        body: "Notification from Render backend",
      },
      token: fcmToken,
    };

    // 3. Send via FCM
    const response = await admin.messaging().send(message);
    console.log('Successfully sent test message:', response);

    res.status(200).json({
      success: true,
      uid: uid,
      token: fcmToken,
      messageId: response
    });

  } catch (error) {
    console.error('Error in testNotification:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// POST endpoint to send notifications (for production use)
app.post('/sendNotification', async (req, res) => {
  const { receiverToken, title, body } = req.body;

  if (!receiverToken || !title || !body) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: receiverToken, title, or body'
    });
  }

  const message = {
    notification: {
      title: title,
      body: body,
    },
    token: receiverToken,
  };

  try {
    const response = await admin.messaging().send(message);
    console.log('Successfully sent message:', response);
    res.status(200).json({
      success: true,
      messageId: response
    });
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
