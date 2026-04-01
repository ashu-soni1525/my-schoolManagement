const { body, param } = require('express-validator')
const { validatorMiddleware } = require('../../middleware/error.middleware')

module.exports.validate = (method) => {
  switch (method) {
    case 'createRole': {
      return [
        body('name')
          .trim()
          .notEmpty()
          .withMessage('Role name is required')
          .isLength({ min: 2 })
          .withMessage('Role name must be at least 2 characters')
          .matches(/^[A-Za-z_ ]+$/)
          .withMessage('Role name must contain only letters'),

        validatorMiddleware,
      ]
    }
    case 'updateRole': {
      return [
        body('name')
          .optional()
          .trim()
          .notEmpty()
          .withMessage('Role name cannot be empty')
          .isLength({ min: 2 })
          .withMessage('Role name must be at least 2 characters')
          .matches(/^[A-Za-z_ ]+$/)
          .withMessage('Role name must contain only letters'),

        validatorMiddleware,
      ]
    }
     case "registerClass": {
      return [
        // Class name
        body("name")
          .notEmpty()
          .trim()
          .withMessage("CLASS_NAME_REQUIRED")
          .isIn([
            "Prep",
            "PreKG",
            "KG",
            "1",
            "2",
            "3",
            "4",
            "5",
            "6",
            "7",
            "8",
            "9",
            "10",
            "11",
            "12",
          ])
          .withMessage("INVALID_CLASS"),
        body("streams")
          .optional()
          .isIn(["Commerce", "Arts", "Science-Math", "Science-Biology"])
          .withMessage("INVALID_STREAM")
          .custom((value, { req }) => {
            const seniorClasses = ["11", "12"];
            const { name } = req.body;

            // Streams required for 11 and 12
            if (seniorClasses.includes(name) && !value) {
              throw new Error("STREAM_REQUIRED_FOR_SENIOR_CLASS");
            }

            // Streams should not exist for <=10
            if (!seniorClasses.includes(name) && value) {
              throw new Error("STREAM_NOT_ALLOWED");
            }

            return true;
          }),

        validatorMiddleware,
      ];
    }
    case "updateClass": {
      return [
        body("name")
          .optional()
          .trim()
          .isIn([
            "Prep",
            "PreKG",
            "KG",
            "1",
            "2",
            "3",
            "4",
            "5",
            "6",
            "7",
            "8",
            "9",
            "10",
            "11",
            "12",
          ])
          .withMessage("INVALID_CLASS"),

        body("section")
          .optional()
          .trim()
          .isIn(["A", "B", "C", "D"])
          .withMessage("INVALID_SECTION"),

        body("streams")
          .optional()
          .isIn(["Commerce", "Arts", "Science-Math", "Science-Biology"])
          .withMessage("INVALID_STREAM"),
        validatorMiddleware,
      ];
    }
  }

}
