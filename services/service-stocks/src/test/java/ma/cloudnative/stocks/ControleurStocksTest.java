package ma.cloudnative.stocks;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ControleurStocksTest {
    @Test void updatesStockForProduct() {
        var controller = new ControleurStocks();
        var updated = controller.set(1L, new ControleurStocks.StockInput(8));
        assertEquals(8, updated.quantity());
        assertEquals(updated, controller.one(1L));
    }
}
