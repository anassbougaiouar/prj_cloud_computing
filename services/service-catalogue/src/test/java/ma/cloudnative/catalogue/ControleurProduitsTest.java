package ma.cloudnative.catalogue;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ControleurProduitsTest {
    @Test void startsWithSeedProductsAndCreatesNewProduct() {
        var controller = new ControleurProduits();
        assertEquals(2, controller.all().size());
        var created = controller.create(new ControleurProduits.ProductInput("Souris", 29.5, "Périphériques"));
        assertEquals(3L, created.id());
        assertEquals(created, controller.one(3L));
    }
}
