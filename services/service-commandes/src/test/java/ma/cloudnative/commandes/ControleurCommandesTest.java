package ma.cloudnative.commandes;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ControleurCommandesTest {
    @Test void createsAndRetrievesOrder() {
        var controller = new ControleurCommandes();
        var created = controller.create(new ControleurCommandes.OrderInput("Client test", 1, 2));
        assertEquals(1L, created.id());
        assertEquals(created, controller.one(created.id()));
    }
}
