RETRY_MINUTES = 10  # how long to wait before asking the courier again


def receive(cart, db, courier):
    order = db.save(cart)  # save first: a courier that is down must not lose orders
    if not courier.request_pickup(order):
        db.plan_retry(order, RETRY_MINUTES)
    return order
