export function createMockPaymentGateway() {
  return {
    async charge({ amountCents, simulateDecline = false }) {
      if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
        throw new Error("Invalid payment amount.");
      }

      // Simulate a declined payment for testing.
      if (simulateDecline) {
        return {
          success: false,
          transactionId: null,
          message: "Payment declined. Please try again.",
        };
      }

      return {
        success: true,
        transactionId: `MOCK-${Date.now()}`,
        amountCents,
        message: "Payment successful.",
      };
    },

    async refund({ amountCents }) {
      if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
        throw new Error("Invalid refund amount.");
      }

      return {
        success: true,
        refundId: `REFUND-${Date.now()}`,
        amountCents,
        message: "Refund processed successfully.",
      };
    },
  };
}
