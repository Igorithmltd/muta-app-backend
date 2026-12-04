const { default: mongoose } = require("mongoose");
const ProductModel = require("../models/product.model");
const ProductCategoryModel = require("../models/productCategory.model");
const UserModel = require("../models/user.model");
const validateData = require("../util/validate");
const BaseService = require("./base");
const FavoriteProductModel = require("../models/favorite.model");

class ProductService extends BaseService {
  async createProduct(req) {
    try {
      const post = req.body;

      // #30: weight/price may be decimals (e.g. 1.5 kg) and numeric strings
      // from form inputs are accepted.
      ProductService.coerceNumbers(post);

      // Validate main product fields
      const validateRule = {
        title: "string|required",
        description: "string|required",
        price: "numeric|required|min:0",
        weight: "numeric|required|min:0",
        category: "string|required",
        keyFeatures: "array|required",
        images: "array|required",
        variations: "array|required|min:1",
      };

      const validateMessage = {
        required: ":attribute is required",
        "string.string": ":attribute must be a string.",
        "integer.integer": ":attribute must be an integer.",
        "numeric.numeric": ":attribute must be a number (e.g. 1 or 1.5).",
        "array.array": ":attribute must be an array.",
      };

      const validateResult = validateData(post, validateRule, validateMessage);
      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      // Extra manual validation for variations
      for (const variation of post.variations) {
        if (
          !variation.color ||
          !variation.size ||
          typeof variation.stock !== "number"
        ) {
          return BaseService.sendFailedResponse({
            error: "Each variation must have color, size, and stock (number)",
          });
        }
      }

      // Check if product already exists
      const existingProduct = await ProductModel.findOne({
        title: post.title,
      });

      if (existingProduct) {
        return BaseService.sendFailedResponse({
          error: "Product with this title already exists",
        });
      }

      // Create and save the product
      const newProduct = new ProductModel(post);
      await newProduct.save();

      return BaseService.sendSuccessResponse({
        message: "Product created successfully",
      });
    } catch (error) {
      console.log(error, "the error");
      return BaseService.sendFailedResponse(this.server_error_message);
    }
  }
  /** Convert numeric strings ("1.5", "2,000") to numbers in place. */
  static coerceNumbers(post) {
    const toNum = (v) => {
      if (typeof v === "string" && v.trim() !== "") {
        const n = Number(v.replace(/,/g, "").trim());
        return Number.isFinite(n) ? n : v;
      }
      return v;
    };
    if (!post) return post;
    post.price = toNum(post.price);
    post.weight = toNum(post.weight);
    if (Array.isArray(post.variations)) {
      for (const v of post.variations) {
        v.stock = toNum(v.stock);
        if (v.price !== undefined) v.price = toNum(v.price);
        if (v.weight !== undefined) v.weight = toNum(v.weight);
      }
    }
    return post;
  }

  /**
   * #30 — validate one step of the admin "Add product" wizard before moving
   * on, so mistakes are caught on the page where they were made.
   * Body: { step: "details" | "variations" | "all", ...fields }
   * Returns { valid, errors: { field: message } }.
   */
  async validateProduct(req) {
    try {
      const post = ProductService.coerceNumbers({ ...(req.body || {}) });
      const step = post.step || "all";
      const errors = {};
      const isNum = (v) => typeof v === "number" && Number.isFinite(v);

      if (step === "details" || step === "all") {
        if (!post.title || !String(post.title).trim()) errors.title = "Title is required";
        if (!post.description || !String(post.description).trim()) errors.description = "Description is required";
        if (!isNum(post.price) || post.price < 0) errors.price = "Price must be a number, e.g. 15000";
        if (!isNum(post.weight) || post.weight < 0) errors.weight = "Weight must be a number in kg, e.g. 1 or 1.5";
        if (!post.category) errors.category = "Category is required";
        if (post.title && !errors.title) {
          const exists = await ProductModel.findOne({
            title: post.title,
            ...(post.productId ? { _id: { $ne: post.productId } } : {}),
          }).select("_id");
          if (exists) errors.title = "A product with this title already exists";
        }
      }
      if (step === "variations" || step === "all") {
        if (!Array.isArray(post.variations) || !post.variations.length) {
          errors.variations = "Add at least one variation";
        } else {
          post.variations.forEach((v, i) => {
            if (!v.color) errors[`variations.${i}.color`] = "Colour is required";
            if (!v.size) errors[`variations.${i}.size`] = "Size is required";
            if (!isNum(v.stock) || v.stock < 0) errors[`variations.${i}.stock`] = "Stock must be a number";
          });
        }
        if (step === "all" && (!Array.isArray(post.images) || !post.images.length)) {
          errors.images = "Add at least one product image";
        }
      }

      return BaseService.sendSuccessResponse({
        message: { valid: Object.keys(errors).length === 0, errors },
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }
  async getAllProducts(req) {
    try {
      const userId = req.user?.id;

      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const skip = (page - 1) * limit;

      const filter = req.query.category ? { category: req.query.category } : {};
      const allProducts = await ProductModel.find(filter)
        .populate("category")
        .skip(skip)
        .limit(limit);
      const totalCount = allProducts.length;

      const totalPages = Math.ceil(totalCount / limit);
      // const totalPages = Math.ceil(totalCount / limit);

      let favoriteProductIds = [];

      if (userId) {
        // Find the user's favorite product IDs
        const favorite = await FavoriteProductModel.findOne({ userId }).select(
          "product"
        );
        if (favorite && favorite.product) {
          favoriteProductIds = favorite.product.map((p) => p.toString());
        }
      }

      // Attach `isFavorite` field to each product
      const productsWithFavoriteFlag = allProducts.map((product) => {
        const isFavorite = favoriteProductIds.includes(product._id.toString());
        return {
          ...product.toObject(),
          isFavorite,
        };
      });

      return BaseService.sendSuccessResponse({
        message: productsWithFavoriteFlag,
        data: {
          pagination: {
            page,
            limit,
            totalPages,
            totalCount,
          },
        },
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async updateProduct(req) {
    try {
      ProductService.coerceNumbers(req.body);
      const { id } = req.params;
      const post = req.body;

      const product = await ProductModel.findById(id);
      if (!product) {
        return BaseService.sendFailedResponse({
          error: "Product not found",
        });
      }

      const existingProduct = await ProductModel.findOne({
        title: post.title,
        _id: { $ne: id },
      });

      if (existingProduct) {
        return BaseService.sendFailedResponse({
          error: "Product with this title already exists",
        });
      }

      await ProductModel.updateOne({ _id: id }, post);
      return BaseService.sendSuccessResponse({
        message: "Product updated successfully",
      });
    } catch (error) {
      console.log(error, "the error");
      BaseService.sendFailedResponse(this.server_error_message);
    }
  }
  async getProduct(req) {
    try {
      const { id } = req.params;
      const userId = req.user?.id;

      const product = await ProductModel.findById(id).populate("category");

      if (!product) {
        return BaseService.sendFailedResponse({
          error: "Product not found",
        });
      }

      let isFavorite = false;

      if (userId) {
        const favorite = await FavoriteProductModel.findOne({
          userId,
          product: id, // check if this product is in the array
        });

        if (favorite) {
          isFavorite = true;
        }
      }

      const productWithFavoriteFlag = {
        ...product.toObject(),
        isFavorite,
      };

      return BaseService.sendSuccessResponse({
        message: productWithFavoriteFlag,
      });
    } catch (error) {
      console.log(error, "the error");
      return BaseService.sendFailedResponse(this.server_error_message);
    }
  }
  async searchProductByTitle(req) {
    try {
      const { title } = req.query;
      const userId = req.user?.id;

      if (!title) {
        return BaseService.sendFailedResponse({
          error: "Product title is required",
        });
      }

      const products = await ProductModel.find({
        title: { $regex: new RegExp(title, "i") }, // case-insensitive search
      }).populate("category");

      if (!products || products.length === 0) {
        return BaseService.sendFailedResponse({
          error: "No products found with the given title",
        });
      }

      let productsWithFavoriteFlag = [];

      if (userId) {
        const favorites = await FavoriteProductModel.find({
          userId,
          product: { $in: products.map((p) => p._id) },
        });

        const favoriteProductIds = new Set(
          favorites.map((f) => f.product.toString())
        );

        productsWithFavoriteFlag = products.map((product) => ({
          ...product.toObject(),
          isFavorite: favoriteProductIds.has(product._id.toString()),
        }));
      } else {
        productsWithFavoriteFlag = products.map((product) => ({
          ...product.toObject(),
          isFavorite: false,
        }));
      }

      return BaseService.sendSuccessResponse({
        message: productsWithFavoriteFlag,
      });
    } catch (error) {
      console.log(error, "the error");
      return BaseService.sendFailedResponse(this.server_error_message);
    }
  }
  async deleteProduct(req) {
    try {
      const { id } = req.params;

      if (!product) {
        return BaseService.sendFailedResponse({
          error: "Product not found",
        });
      }
      const product = await ProductModel.findByIdAndDelete(id);

      return BaseService.sendSuccessResponse({
        message: "Product deleted successfully",
      });
    } catch (error) {
      console.log(error, "the error");
      BaseService.sendFailedResponse(this.server_error_message);
    }
  }
  async createProductCategory(req) {
    try {
      const post = req.body;
      const validateRule = {
        title: "string|required",
      };
      const validateMessage = {
        required: ":attribute is required",
        "string.string": ":attribute must be a string.",
        "integer.integer": ":attribute must be a integer.",
      };

      const validateResult = validateData(post, validateRule, validateMessage);
      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const existingProductCategory = await ProductCategoryModel.findOne({
        title: post.title,
      });
      if (existingProductCategory) {
        return BaseService.sendFailedResponse({
          error: "Product with this title already exists",
        });
      }
      const newProductCategory = new ProductCategoryModel(post);
      await newProductCategory.save();
      return BaseService.sendSuccessResponse({
        message: "Product category created successfully",
      });
    } catch (error) {
      console.log(error, "the error");
      BaseService.sendFailedResponse(this.server_error_message);
    }
  }
  async getAllProductsCategories(req) {
    try {
      const allProductsCategory = await ProductCategoryModel.find();
      return BaseService.sendSuccessResponse({ message: allProductsCategory });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async updateProductCategory(req) {
    try {
      const { id } = req.params;
      const post = req.body;

      const productCategory = await ProductCategoryModel.findById(id);
      if (!productCategory) {
        return BaseService.sendFailedResponse({
          error: "Product category not found",
        });
      }

      const existingProductCategory = await ProductModel.findOne({
        title: post.title,
        _id: { $ne: id },
      });

      if (existingProductCategory) {
        return BaseService.sendFailedResponse({
          error: "Product category with this title already exists",
        });
      }

      await ProductCategoryModel.updateOne({ _id: id }, post);
      return BaseService.sendSuccessResponse({
        message: "Product category updated successfully",
      });
    } catch (error) {
      console.log(error, "the error");
      BaseService.sendFailedResponse(this.server_error_message);
    }
  }
  async getProductCategory(req) {
    try {
      const { id } = req.params;

      const productCategory = await ProductModel.findById(id);
      if (!productCategory) {
        return BaseService.sendFailedResponse({
          error: "Product category not found",
        });
      }

      return BaseService.sendSuccessResponse({ message: productCategory });
    } catch (error) {
      console.log(error, "the error");
      BaseService.sendFailedResponse(this.server_error_message);
    }
  }
  async deleteProductCategory(req) {
    try {
      const { id } = req.params;

      if (!productCategory) {
        return BaseService.sendFailedResponse({
          error: "Product not found",
        });
      }
      const productCategory = await ProductCategoryModel.findByIdAndDelete(id);

      return BaseService.sendSuccessResponse({
        message: "Product category deleted successfully",
      });
    } catch (error) {
      console.log(error, "the error");
      BaseService.sendFailedResponse(this.server_error_message);
    }
  }
  async getFavorites(req) {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const skip = (page - 1) * limit;

      const userId = req.user.id;

      // Find or create the user's favorite record
      let favorites = await FavoriteProductModel.find({ userId })
        .populate("product")
        .skip(skip)
        .limit(limit);

      const totalCount = favorites.length;

      return BaseService.sendSuccessResponse({
        message: favorites,
        data: {
          pagination: {
            page,
            limit,
            totalPages: Math.ceil(totalCount / limit),
            totalCount,
          },
        }
      });
    } catch (error) {
      console.error("Add to favorites error:", error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async addProductToFavorites(req) {
    try {
      const userId = req.user.id;
      const { productId } = req.body;

      // Ensure product exists
      const product = await ProductModel.findById(productId);
      if (!product) {
        return BaseService.sendFailedResponse({ error: "Product not found" });
      }

      // Find or create the user's favorite record
      let favoriteRecord = await FavoriteProductModel.findOne({ userId });

      if (favoriteRecord) {
        // Check if already favorited
        if (favoriteRecord.product.includes(productId)) {
          return BaseService.sendSuccessResponse({
            message: "Product is already in favorites",
          });
        }

        // Add product to existing favorites
        favoriteRecord.product.push(productId);
      } else {
        // Create new favorite record
        favoriteRecord = new FavoriteProductModel({
          userId,
          product: [productId],
        });
      }

      await favoriteRecord.save();

      return BaseService.sendSuccessResponse({
        message: "Product added to favorites",
      });
    } catch (error) {
      console.error("Add to favorites error:", error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async removeFavoriteProduct(req) {
    try {
      const userId = req.user.id;
      const { productId } = req.body;

      const favoriteRecord = await FavoriteProductModel.findOne({ userId });

      if (!favoriteRecord || !favoriteRecord.product.includes(productId)) {
        return BaseService.sendFailedResponse({
          message: "Product is not in favorites",
        });
      }

      // Filter out the productId
      favoriteRecord.product = favoriteRecord.product.filter(
        (favId) => favId.toString() !== productId
      );
      await favoriteRecord.save();

      return BaseService.sendSuccessResponse({
        message: "Product removed from favorites",
      });
    } catch (error) {
      console.error("Remove from favorites error:", error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async reviewProduct(req) {
    try {
      const userId = req.user.id;
      const { id } = req.params;
      const { rating, comment } = req.body;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        return BaseService.sendFailedResponse({ error: "Invalid product ID" });
      }

      if (!rating || rating < 1 || rating > 5) {
        return BaseService.sendFailedResponse({
          error: "Rating must be between 1 and 5",
        });
      }

      const product = await ProductModel.findById(id);
      if (!product)
        return BaseService.sendFailedResponse({ error: "Product not found" });

      // Check if user has already reviewed
      const existingReviewIndex = product.reviews.findIndex(
        (r) => r.user.toString() === userId
      );

      if (existingReviewIndex !== -1) {
        // Update existing review
        product.reviews[existingReviewIndex].rating = rating;
        product.reviews[existingReviewIndex].comment =
          comment || product.reviews[existingReviewIndex].comment;
        product.reviews[existingReviewIndex].createdAt = new Date();
      } else {
        // Add new review
        product.reviews.push({
          user: userId,
          rating,
          comment,
          createdAt: new Date(),
        });
      }

      // Recalculate average rating and number of reviews
      product.numReviews = product.reviews.length;
      product.rating =
        product.reviews.reduce((acc, item) => acc + item.rating, 0) /
        product.numReviews;

      await product.save();

      return BaseService.sendSuccessResponse({
        message: "Review added successfully",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async getAllProductReview(req) {
    try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        return BaseService.sendFailedResponse({ error: "Invalid product ID" });
      }

      const product = await ProductModel.findById(id).select("reviews");

      if (!product)
        return BaseService.sendFailedResponse({ error: "Product not found" });

      return BaseService.sendSuccessResponse({
        message: product.reviews,
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
}

module.exports = ProductService;
