const axios = require("axios");

const FULFILLMENT_URL =
  process.env.FULFILLMENT_API_URL ||
  "https://jsonplaceholder.typicode.com/posts";

/**
 * Calls the external fulfillment API.
 * Returns the fulfillment ID from the response.
 *
 * @param {string} clientId - The client placing the order
 * @param {string} orderId  - The internal order ID
 * @returns {Promise<string>} The fulfillment ID
 */
async function callFulfillmentApi(clientId, orderId) {
  try {
    const response = await axios.post(
      FULFILLMENT_URL,
      {
        userId: clientId,
        title: orderId,
      },
      {
        headers: { "Content-Type": "application/json" },
        timeout: 10000, // 10 second timeout
      }
    );

    const fulfillmentId = response.data?.id;

    if (!fulfillmentId) {
      throw new Error("Fulfillment API returned no ID");
    }

    return String(fulfillmentId);
  } catch (error) {
    if (error.response) {
      throw new Error(
        `Fulfillment API error: ${error.response.status} - ${error.response.statusText}`
      );
    } else if (error.code === "ECONNABORTED") {
      throw new Error("Fulfillment API timeout");
    } else {
      throw new Error(`Fulfillment API unreachable: ${error.message}`);
    }
  }
}

module.exports = { callFulfillmentApi };
