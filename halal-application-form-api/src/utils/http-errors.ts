export class HTTPClientError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export class HTTP400Error extends HTTPClientError {
  constructor(message: string = "Bad Request") {
    super(400, message);
  }
}

export class HTTP401Error extends HTTPClientError {
  constructor(message: string = "Unauthorized") {
    super(401, message);
  }
}

export class HTTP404Error extends HTTPClientError {
  constructor(message: string = "Not Found") {
    super(404, message);
  }
}
