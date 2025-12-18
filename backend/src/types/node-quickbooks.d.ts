declare module 'node-quickbooks' {
  class QuickBooks {
    constructor(
      consumerKey: string,
      consumerSecret: string,
      oauthToken: string,
      oauthTokenSecret: string,
      realmId: string,
      useSandbox: boolean,
      enableLogging: boolean,
      minorversion: string,
      refreshToken?: string,
      refreshTokenSecret?: string,
      callbackUrl?: string | null
    );

    createInvoice(invoice: any, callback: (error: any, invoice: any) => void): void;
    createBill(bill: any, callback: (error: any, bill: any) => void): void;
    createCustomer(customer: any, callback: (error: any, customer: any) => void): void;
    createVendor(vendor: any, callback: (error: any, vendor: any) => void): void;
    getInvoice(id: string, callback: (error: any, invoice: any) => void): void;
    query(query: string, callback: (error: any, results: any) => void): void;
    findAccounts(params: any, callback: (error: any, accounts: any) => void): void;
  }

  export = QuickBooks;
}










