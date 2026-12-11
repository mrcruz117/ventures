FROM golang:1.24-alpine AS build
WORKDIR /src
COPY server/ .
RUN CGO_ENABLED=0 go build -o /coneplan .

FROM gcr.io/distroless/static
COPY --from=build /coneplan /coneplan
COPY web/ /web/
ENV WEB_DIR=/web PORT=8080
EXPOSE 8080
ENTRYPOINT ["/coneplan"]
