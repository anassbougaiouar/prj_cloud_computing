FROM maven:3.9.11-eclipse-temurin-17 AS build
WORKDIR /workspace
COPY pom.xml .
COPY services/service-catalogue/pom.xml services/service-catalogue/pom.xml
COPY services/api-gateway/pom.xml services/api-gateway/pom.xml
COPY services/service-stocks/pom.xml services/service-stocks/pom.xml
COPY services/service-commandes/pom.xml services/service-commandes/pom.xml
RUN mvn -q -pl services/service-catalogue -am dependency:go-offline
COPY services/service-catalogue/src services/service-catalogue/src
RUN mvn -q -pl services/service-catalogue -am package -DskipTests
COPY infrastructure/controle-sante/SondeSante.java /tmp/SondeSante.java
RUN javac -d /healthcheck /tmp/SondeSante.java
FROM eclipse-temurin:17-jre
WORKDIR /app
RUN useradd --system --uid 10001 app
COPY --from=build /workspace/services/service-catalogue/target/catalog-service-*.jar app.jar
COPY --from=build /healthcheck /app/healthcheck
USER 10001
EXPOSE 8081
ENTRYPOINT ["java","-XX:MaxRAMPercentage=70.0","-jar","/app/app.jar"]
