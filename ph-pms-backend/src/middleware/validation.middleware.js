export const validate = (
  schema,
  source = "body"
) => {
  return (req, res, next) => {
    try {
      const result = schema.safeParse(
        req[source]
      );

      if (!result.success) {
        return res.status(422).json({
          success: false,
          message: "Validation failed",
          errors: result.error.issues.map(
            (issue) => ({
              field:
                issue.path.join("."),
              message:
                issue.message,
            })
          ),
        });
      }

      /**
       * Express 5:
       * req.query is read-only.
       *
       * Therefore we cannot do:
       *
       * req.query = result.data;
       *
       * Store validated query data separately.
       */
      if (source === "query") {
        req.validated =
          req.validated || {};

        req.validated.query =
          result.data;
      } else if (source === "params") {
        req.validated =
          req.validated || {};

        req.validated.params =
          result.data;
      } else if (source === "headers") {
        req.validated =
          req.validated || {};

        req.validated.headers =
          result.data;
      } else {
        /**
         * req.body is writable in Express 5.
         */
        req.body = result.data;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

export const getValidatedQuery = (req) => {
  return (
    req.validated?.query ??
    req.query
  );
};

export const getValidatedParams = (req) => {
  return (
    req.validated?.params ??
    req.params
  );
};

export const getValidatedHeaders = (req) => {
  return (
    req.validated?.headers ??
    req.headers
  );
};