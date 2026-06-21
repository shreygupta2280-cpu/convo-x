const express = require('express');
const admin = require('firebase-admin');
const app = express();
const port = process.env.PORT || 3000;

// Enable JSON body parsing for POST requests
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
  } catch (error) {
    console.error("Error parsing FIREBASE_SERVICE_ACCOUNT environment variable:", error);
  }
} else {
  console.warn("FIREBASE_SERVICE_ACCOUNT environment variable is missing. FCM functionality will be disabled.");
}

// Root Endpoint
app.get('/', (req, res) => {
  res.send('Convo-X Backend Running');
});

// Temporary GET endpoint for testing notifications via browser
// Usage: https://convo-x-fk5z.onrender.com/testNotification?uid=USER_ID_HERE
app.get('/testNotification', async (req, res) => {
  const uid = req.query.uid;

  if (!uid) {
    return res.status(400).json({
      success: false,
      error: 'Missing required query parameter: uid'
    });
  }

  try {
    // 1. Fetch the FCM token for the specific UID from Realtime Database
    const snapshot = await admin.database().ref(`Users/${uid}/fcmToken`).once('value');
    const fcmToken = snapshot.val();

    if (!fcmToken) {
      return res.status(404).json({
        success: false,
        error: `FCM token not found for UID: ${uid}`
      });
    }

    // 2. Prepare the notification payload
    const message = {
      notification: {
        title: "Convo-X Test",
        body: "Notification from Render backend",
      },
      token: fcmToken,
    };

    // 3. Send the message via FCM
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

// POST endpoint for production notification sending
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

// Start Server
app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
