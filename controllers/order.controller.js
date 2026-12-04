
const OrderService = require("../services/order.service");
const BaseController = require("./base");


class OrderController extends BaseController {
    async createOrder(req, res){
        const orderService = new OrderService()
        const createOrder = await orderService.createOrder(req)
        if(!createOrder.success){
            return BaseController.sendFailedResponse(res, createOrder.data)
        }
        return BaseController.sendSuccessResponse(res, createOrder.data)
    }
    async getUserOrders(req, res){
        const orderService = new OrderService()
        const getUserOrders = await orderService.getUserOrders(req)
        if(!getUserOrders.success){
            return BaseController.sendFailedResponse(res, getUserOrders.data)
        }
        return BaseController.sendSuccessResponse(res, getUserOrders.data)
    }
    async getOrderPrice(req, res){
        const orderService = new OrderService()
        const getOrderPrice = await orderService.getOrderPrice(req)
        if(!getOrderPrice.success){
            return BaseController.sendFailedResponse(res, getOrderPrice.data)
        }
        return BaseController.sendSuccessResponse(res, getOrderPrice.data)
    }
    async getOrderById(req, res){
        const orderService = new OrderService()
        const getOrderById = await orderService.getOrderById(req)
        if(!getOrderById.success){
            return BaseController.sendFailedResponse(res, getOrderById.data)
        }
        return BaseController.sendSuccessResponse(res, getOrderById.data)
    }
    async getAllOrders(req, res){
        const orderService = new OrderService()
        const getAllOrders = await orderService.getAllOrders(req)
        if(!getAllOrders.success){
            return BaseController.sendFailedResponse(res, getAllOrders.data)
        }
        return BaseController.sendSuccessResponse(res, getAllOrders.data)
    }
    async cancelOrder(req, res){
        const orderService = new OrderService()
        const cancelOrder = await orderService.cancelOrder(req)
        if(!cancelOrder.success){
            return BaseController.sendFailedResponse(res, cancelOrder.data)
        }
        return BaseController.sendSuccessResponse(res, cancelOrder.data)
    }
    async updateOrderStatus(req, res){
        const orderService = new OrderService()
        const updateOrderStatus = await orderService.updateOrderStatus(req)
        if(!updateOrderStatus.success){
            return BaseController.sendFailedResponse(res, updateOrderStatus.data)
        }
        return BaseController.sendSuccessResponse(res, updateOrderStatus.data)
    }
    async rateOrder(req, res){
        const result = await new OrderService().rateOrder(req)
        if(!result.success){
            return BaseController.sendFailedResponse(res, result.data)
        }
        return BaseController.sendSuccessResponse(res, result.data)
    }
    async getOrderReviews(req, res){
        const result = await new OrderService().getOrderReviews(req)
        if(!result.success){
            return BaseController.sendFailedResponse(res, result.data)
        }
        return BaseController.sendSuccessResponse(res, result.data)
    }
}

module.exports = OrderController;